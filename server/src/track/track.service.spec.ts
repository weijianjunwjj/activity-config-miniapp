import { BadRequestException } from '@nestjs/common'
import { TrackService } from './track.service'

function makeService() {
  const created: any = { captured: null }
  const prisma = {
    trackEvent: {
      create: jest.fn().mockImplementation(({ data }: any) => {
        created.captured = data
        return Promise.resolve({ id: 'trk_1', ...data })
      }),
    },
  }
  const service = new TrackService(prisma as any)
  return { service, prisma, created }
}

describe('TrackService.track', () => {
  it('stores payloadJson=null when payload absent', async () => {
    const { service, created } = makeService()
    const res = await service.track({ activityId: 'a1', mockUserId: 'u1', eventType: 'view' })
    expect(res).toEqual({ id: 'trk_1' })
    expect(created.captured.payloadJson).toBeNull()
    expect(created.captured.eventType).toBe('view')
    expect(created.captured.activityId).toBe('a1')
    expect(created.captured.mockUserId).toBe('u1')
  })

  it('stringifies payload when present', async () => {
    const { service, created } = makeService()
    await service.track({
      activityId: 'a1',
      mockUserId: 'u1',
      eventType: 'click_apply',
      payload: { from: 'banner' },
    })
    expect(created.captured.payloadJson).toBe(JSON.stringify({ from: 'banner' }))
  })

  it('submit_success does not require reason', async () => {
    const { service, created } = makeService()
    await service.track({ activityId: 'a1', mockUserId: 'u1', eventType: 'submit_success' })
    expect(created.captured.payloadJson).toBeNull()
  })

  it('submit_failed with valid reason writes through', async () => {
    const { service, created } = makeService()
    await service.track({
      activityId: 'a1',
      mockUserId: 'u1',
      eventType: 'submit_failed',
      payload: { reason: 'missing_required' },
    })
    expect(created.captured.payloadJson).toBe(JSON.stringify({ reason: 'missing_required' }))
  })

  it('submit_failed without payload throws 400', async () => {
    const { service } = makeService()
    await expect(
      service.track({ activityId: 'a1', mockUserId: 'u1', eventType: 'submit_failed' }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('submit_failed payload without reason throws 400', async () => {
    const { service } = makeService()
    await expect(
      service.track({ activityId: 'a1', mockUserId: 'u1', eventType: 'submit_failed', payload: { foo: 'bar' } }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('submit_failed reason whitespace-only throws 400', async () => {
    const { service } = makeService()
    await expect(
      service.track({ activityId: 'a1', mockUserId: 'u1', eventType: 'submit_failed', payload: { reason: '   ' } }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('submit_failed reason non-string throws 400', async () => {
    const { service } = makeService()
    await expect(
      service.track({ activityId: 'a1', mockUserId: 'u1', eventType: 'submit_failed', payload: { reason: 123 } }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('400 body carries message only, no reason field (avoid funnel mixup)', async () => {
    const { service } = makeService()
    try {
      await service.track({ activityId: 'a1', mockUserId: 'u1', eventType: 'submit_failed' })
      throw new Error('should have thrown')
    } catch (e) {
      const body = (e as BadRequestException).getResponse() as Record<string, unknown>
      expect(body.message).toBe('submit_failed event requires payload.reason')
      expect('reason' in body).toBe(false)
    }
  })
})
