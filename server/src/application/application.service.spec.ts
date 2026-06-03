import { BadRequestException, NotFoundException } from '@nestjs/common'
import { ApplicationService } from './application.service'
import { computeSchemaHash } from '../common/schema-hash'
import type { ActivityField } from '../common/activity-schema.types'

// 轻量 mock PrismaService：activity.findUnique 返回预置 row；application.create 回显捕获 data。
function makeService(activityRow: any) {
  const created: any = { captured: null }
  const prisma = {
    activity: { findUnique: jest.fn().mockResolvedValue(activityRow) },
    application: {
      create: jest.fn().mockImplementation(({ data }: any) => {
        created.captured = data
        return Promise.resolve({ id: 'app_1', ...data })
      }),
    },
  }
  const service = new ApplicationService(prisma as any)
  return { service, prisma, created }
}

const fields: ActivityField[] = [
  { key: 'name', label: '姓名', type: 'input', required: true },
  { key: 'phone', label: '手机号', type: 'phone', required: true },
  { key: 'city', label: '城市', type: 'select', required: false, options: ['北京', '上海'] },
]
const fieldsJson = JSON.stringify(fields)

describe('ApplicationService.apply', () => {
  it('throws 404 when activity not found', async () => {
    const { service } = makeService(null)
    await expect(service.apply('x', { mockUserId: 'u1', formData: {} })).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('throws 404 when activity is draft', async () => {
    const { service } = makeService({ id: 'a1', status: 'draft', fieldsJson })
    await expect(service.apply('a1', { mockUserId: 'u1', formData: {} })).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('throws 400 activity_offline when offline', async () => {
    const { service } = makeService({ id: 'a1', status: 'offline', fieldsJson })
    await expect(
      service.apply('a1', { mockUserId: 'u1', formData: {} }),
    ).rejects.toMatchObject({ response: { reason: 'activity_offline', message: '活动已结束' } })
  })

  it('throws 400 with field validation reason (missing_required)', async () => {
    const { service } = makeService({ id: 'a1', status: 'online', fieldsJson })
    await expect(
      service.apply('a1', { mockUserId: 'u1', formData: { phone: '13800138000' } }),
    ).rejects.toMatchObject({ response: { reason: 'missing_required', fieldKey: 'name' } })
  })

  it('throws 400 invalid_type for bad phone', async () => {
    const { service } = makeService({ id: 'a1', status: 'online', fieldsJson })
    await expect(
      service.apply('a1', { mockUserId: 'u1', formData: { name: '张三', phone: '123' } }),
    ).rejects.toMatchObject({ response: { reason: 'invalid_type', fieldKey: 'phone' } })
  })

  it('throws 400 invalid_option for out-of-range select', async () => {
    const { service } = makeService({ id: 'a1', status: 'online', fieldsJson })
    await expect(
      service.apply('a1', {
        mockUserId: 'u1',
        formData: { name: '张三', phone: '13800138000', city: '广州' },
      }),
    ).rejects.toMatchObject({ response: { reason: 'invalid_option', fieldKey: 'city' } })
  })

  it('writes snapshot verbatim, canonical hash, filtered+trimmed formData on success', async () => {
    const { service, created } = makeService({ id: 'a1', status: 'online', fieldsJson })
    const res = await service.apply('a1', {
      mockUserId: 'u1',
      formData: { name: '张三', phone: '  13800138000  ', city: '北京', extra: 'x' },
    })

    expect(res).toEqual({ id: 'app_1' })
    expect(created.captured.activityId).toBe('a1')
    expect(created.captured.mockUserId).toBe('u1')
    // snapshot 逐字
    expect(created.captured.fieldsSnapshotJson).toBe(fieldsJson)
    // hash canonical
    expect(created.captured.schemaHash).toBe(computeSchemaHash(fields))
    expect(created.captured.schemaHash).toMatch(/^[0-9a-f]{16}$/)
    // formDataJson 剥 extra + phone trim
    expect(created.captured.formDataJson).toBe(
      JSON.stringify({ name: '张三', phone: '13800138000', city: '北京' }),
    )
  })

  it('keeps snapshot raw order while hash normalizes key order', async () => {
    const messyFields = [{ label: '姓名', required: true, type: 'input', key: 'name' }]
    const messyJson = JSON.stringify(messyFields)
    const { service, created } = makeService({ id: 'a2', status: 'online', fieldsJson: messyJson })

    await service.apply('a2', { mockUserId: 'u1', formData: { name: '张三' } })

    expect(created.captured.fieldsSnapshotJson).toBe(messyJson) // 保留原始乱序书写
    expect(created.captured.schemaHash).toBe(
      computeSchemaHash([{ key: 'name', label: '姓名', type: 'input', required: true }]),
    ) // hash 归一
  })
})
