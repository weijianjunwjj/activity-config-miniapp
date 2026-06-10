import { NotFoundException } from '@nestjs/common'
import { AdminTracksService } from './admin-tracks.service'

function makeService(opts: { activity?: unknown; rows?: unknown[]; total?: number }) {
  const activity = opts.activity === undefined ? { id: 'a1' } : opts.activity
  const rows = opts.rows ?? []
  const captured: { findMany?: any } = {}
  const prisma = {
    activity: { findUnique: jest.fn().mockResolvedValue(activity) },
    trackEvent: {
      count: jest.fn().mockResolvedValue(opts.total ?? rows.length),
      findMany: jest.fn().mockImplementation((args: any) => {
        captured.findMany = args
        return Promise.resolve(rows)
      }),
    },
  }
  return { service: new AdminTracksService(prisma as never), captured }
}

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'trk_1',
    mockUserId: 'u1',
    eventType: 'view',
    payloadJson: null,
    createdAt: new Date('2026-06-08T00:00:00.000Z'),
    ...over,
  }
}

describe('AdminTracksService.list', () => {
  it('throws 404 when activity not found', async () => {
    const { service } = makeService({ activity: null })
    await expect(service.list('x', 50, 0)).rejects.toBeInstanceOf(NotFoundException)
  })

  it('orders by createdAt desc + id desc (stable tiebreak) with take/skip', async () => {
    const { service, captured } = makeService({ rows: [row()], total: 9 })
    const res = await service.list('a1', 20, 40)
    expect(captured.findMany).toMatchObject({
      where: { activityId: 'a1' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 20,
      skip: 40,
    })
    expect(res).toMatchObject({ total: 9, limit: 20, offset: 40 })
  })

  it('maps fields + iso createdAt, passes eventType through', async () => {
    const { service } = makeService({
      rows: [row({ eventType: 'submit_failed', payloadJson: JSON.stringify({ reason: 'invalid_type' }) })],
    })
    const res = await service.list('a1', 50, 0)
    expect(res.items[0]).toEqual({
      id: 'trk_1',
      mockUserId: 'u1',
      eventType: 'submit_failed',
      payload: { reason: 'invalid_type' },
      createdAt: '2026-06-08T00:00:00.000Z',
    })
  })

  it('payload defensive: null / invalid JSON / array / non-object → null (二审 #2)', async () => {
    const { service } = makeService({
      rows: [
        row({ id: 't_null', payloadJson: null }),
        row({ id: 't_bad', payloadJson: '{not json' }),
        row({ id: 't_arr', payloadJson: JSON.stringify([1, 2]) }),
        row({ id: 't_str', payloadJson: JSON.stringify('hello') }),
        row({ id: 't_ok', payloadJson: JSON.stringify({ from: 'banner' }) }),
      ],
    })
    const res = await service.list('a1', 50, 0)
    const byId = Object.fromEntries(res.items.map((i) => [i.id, i.payload]))
    expect(byId['t_null']).toBeNull()
    expect(byId['t_bad']).toBeNull()
    expect(byId['t_arr']).toBeNull()
    expect(byId['t_str']).toBeNull()
    expect(byId['t_ok']).toEqual({ from: 'banner' })
  })

  it('returns empty items when none', async () => {
    const { service } = makeService({ rows: [] })
    const res = await service.list('a1', 50, 0)
    expect(res).toEqual({ total: 0, limit: 50, offset: 0, items: [] })
  })
})
