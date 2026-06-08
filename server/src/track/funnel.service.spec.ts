import { NotFoundException } from '@nestjs/common'
import { FunnelService } from './funnel.service'

// mock prisma：
// - activity.findUnique 控制 404 分支
// - trackEvent.groupBy 模拟 COUNT(DISTINCT mockUserId)：按 where.eventType 返回去重后的 mockUserId 行
// - trackEvent.findMany 模拟 submit_failed 的 payloadJson 拉取
type Ev = { mockUserId: string; eventType: string; payloadJson?: string | null }

function makeService(opts: { activityExists?: boolean; events?: Ev[] }) {
  const activityExists = opts.activityExists ?? true
  const events = opts.events ?? []

  const prisma = {
    activity: {
      findUnique: jest.fn().mockResolvedValue(activityExists ? { id: 'a1' } : null),
    },
    trackEvent: {
      groupBy: jest.fn().mockImplementation(({ where }: any) => {
        const distinct = new Set(
          events.filter((e) => e.eventType === where.eventType).map((e) => e.mockUserId),
        )
        return Promise.resolve([...distinct].map((mockUserId) => ({ mockUserId })))
      }),
      findMany: jest.fn().mockImplementation(({ where }: any) => {
        return Promise.resolve(
          events
            .filter((e) => e.eventType === where.eventType)
            .map((e) => ({ payloadJson: e.payloadJson ?? null })),
        )
      }),
    },
  }
  return { service: new FunnelService(prisma as any), prisma }
}

const failed = (mockUserId: string, reason?: unknown, raw?: string | null): Ev => ({
  mockUserId,
  eventType: 'submit_failed',
  payloadJson: raw !== undefined ? raw : reason === undefined ? null : JSON.stringify({ reason }),
})

describe('FunnelService.getFunnel', () => {
  it('throws 404 when activity does not exist', async () => {
    const { service } = makeService({ activityExists: false })
    await expect(service.getFunnel('missing')).rejects.toBeInstanceOf(NotFoundException)
  })

  it('returns all-zero funnel for activity with no events', async () => {
    const { service } = makeService({ events: [] })
    const r = await service.getFunnel('a1')
    expect(r).toEqual({
      viewUV: 0,
      clickApplyUV: 0,
      submitSuccessUV: 0,
      submitFailedUV: 0,
      clickRate: 0,
      submitRate: 0,
      failRate: 0,
      failureReasons: [],
    })
  })

  it('UV dedups by mockUserId per eventType (key = activityId+mockUserId+eventType)', async () => {
    const { service } = makeService({
      events: [
        { mockUserId: 'u1', eventType: 'view' },
        { mockUserId: 'u1', eventType: 'view' }, // 同用户重复 view → 仍算 1 UV
        { mockUserId: 'u2', eventType: 'view' },
        { mockUserId: 'u1', eventType: 'click_apply' },
        { mockUserId: 'u1', eventType: 'submit_success' },
      ],
    })
    const r = await service.getFunnel('a1')
    expect(r.viewUV).toBe(2)
    expect(r.clickApplyUV).toBe(1)
    expect(r.submitSuccessUV).toBe(1)
    expect(r.submitFailedUV).toBe(0)
  })

  it('computes conversion rates with Math.max(_,1) guard', async () => {
    const { service } = makeService({
      events: [
        { mockUserId: 'u1', eventType: 'view' },
        { mockUserId: 'u2', eventType: 'view' },
        { mockUserId: 'u3', eventType: 'view' },
        { mockUserId: 'u4', eventType: 'view' },
        { mockUserId: 'u1', eventType: 'click_apply' },
        { mockUserId: 'u2', eventType: 'click_apply' },
        { mockUserId: 'u1', eventType: 'submit_success' },
        { mockUserId: 'u2', eventType: 'submit_failed' },
      ],
    })
    const r = await service.getFunnel('a1')
    // viewUV=4, clickApplyUV=2, submitSuccessUV=1, submitFailedUV=1
    expect(r.clickRate).toBeCloseTo(2 / 4)
    expect(r.submitRate).toBeCloseTo(1 / 2)
    expect(r.failRate).toBeCloseTo(1 / 2)
  })

  it('rates are 0 when denominators are 0 (no NaN/Infinity)', async () => {
    const { service } = makeService({
      events: [{ mockUserId: 'u1', eventType: 'submit_success' }],
    })
    const r = await service.getFunnel('a1')
    // viewUV=0, clickApplyUV=0 → 分母被 max 成 1
    expect(r.clickRate).toBe(0)
    expect(r.submitRate).toBe(1) // submitSuccessUV(1)/max(0,1)=1
    expect(r.failRate).toBe(0)
    expect(Number.isFinite(r.clickRate)).toBe(true)
    expect(Number.isFinite(r.submitRate)).toBe(true)
  })

  it('groups failure reasons by event count and sorts desc, top 5', async () => {
    const { service } = makeService({
      events: [
        failed('u1', 'missing_required'),
        failed('u2', 'missing_required'),
        failed('u3', 'missing_required'),
        failed('u4', 'invalid_type'),
        failed('u5', 'invalid_type'),
        failed('u6', 'invalid_option'),
        failed('u7', 'activity_offline'),
        failed('u8', 'r_extra'),
        failed('u9', 'z_last'),
      ],
    })
    const r = await service.getFunnel('a1')
    expect(r.failureReasons).toHaveLength(5)
    expect(r.failureReasons[0]).toEqual({ reason: 'missing_required', count: 3 })
    expect(r.failureReasons[1]).toEqual({ reason: 'invalid_type', count: 2 })
    // 其余 count=1 的按 reason 字典序：activity_offline < invalid_option < r_extra < z_last
    expect(r.failureReasons[2]).toEqual({ reason: 'activity_offline', count: 1 })
    expect(r.failureReasons[3]).toEqual({ reason: 'invalid_option', count: 1 })
    expect(r.failureReasons[4]).toEqual({ reason: 'r_extra', count: 1 })
  })

  it('failure reason counting is by event, not deduped by user', async () => {
    const { service } = makeService({
      events: [failed('u1', 'missing_required'), failed('u1', 'missing_required')],
    })
    const r = await service.getFunnel('a1')
    expect(r.failureReasons).toEqual([{ reason: 'missing_required', count: 2 }])
  })

  it('skips malformed/missing reason payloads defensively', async () => {
    const { service } = makeService({
      events: [
        failed('u1', undefined), // payloadJson=null
        failed('u2', undefined, '{bad json'), // 非法 JSON
        failed('u3', undefined, JSON.stringify({ foo: 'bar' })), // 无 reason 字段
        failed('u4', '   '), // 空白 reason
        failed('u5', 123 as unknown as string), // 非 string reason
        failed('u6', 'real_reason'), // 唯一有效
      ],
    })
    const r = await service.getFunnel('a1')
    expect(r.failureReasons).toEqual([{ reason: 'real_reason', count: 1 }])
    // submitFailedUV 仍按 UV 统计全部 6 个用户（脏数据只影响 reason 分组，不影响 UV）
    expect(r.submitFailedUV).toBe(6)
  })
})
