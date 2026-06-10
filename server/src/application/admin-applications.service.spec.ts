import { NotFoundException } from '@nestjs/common'
import { AdminApplicationsService } from './admin-applications.service'
import { computeSchemaHash } from '../common/schema-hash'
import type { ActivityField } from '../common/activity-schema.types'

const fields: ActivityField[] = [
  { key: 'name', label: '姓名', type: 'input', required: true },
  { key: 'phone', label: '手机号', type: 'phone', required: true },
]
const fieldsJson = JSON.stringify(fields)

function makeService(opts: { activity?: unknown; rows?: unknown[]; total?: number }) {
  const activity = opts.activity === undefined ? { id: 'a1', fieldsJson } : opts.activity
  const rows = opts.rows ?? []
  const captured: { findMany?: unknown } = {}
  const prisma = {
    activity: { findUnique: jest.fn().mockResolvedValue(activity) },
    application: {
      count: jest.fn().mockResolvedValue(opts.total ?? rows.length),
      findMany: jest.fn().mockImplementation((args: unknown) => {
        captured.findMany = args
        return Promise.resolve(rows)
      }),
    },
  }
  return { service: new AdminApplicationsService(prisma as never), captured }
}

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'app_1',
    mockUserId: 'u1',
    formDataJson: JSON.stringify({ name: '张三', phone: '13800138000' }),
    fieldsSnapshotJson: fieldsJson,
    schemaHash: computeSchemaHash(fields),
    createdAt: new Date('2026-06-08T00:00:00.000Z'),
    ...over,
  }
}

describe('AdminApplicationsService.list', () => {
  it('throws 404 when activity not found', async () => {
    const { service } = makeService({ activity: null })
    await expect(service.list('x', 50, 0)).rejects.toBeInstanceOf(NotFoundException)
  })

  it('returns canonical currentSchemaHash + empty envelope when no records', async () => {
    const { service } = makeService({ rows: [] })
    const res = await service.list('a1', 50, 0)
    expect(res.currentSchemaHash).toBe(computeSchemaHash(fields))
    expect(res).toMatchObject({ total: 0, limit: 50, offset: 0, items: [] })
  })

  it('passes limit/offset as take/skip and orders by createdAt desc', async () => {
    const { service, captured } = makeService({ rows: [row()], total: 7 })
    const res = await service.list('a1', 20, 40)
    expect(captured.findMany).toMatchObject({
      where: { activityId: 'a1' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      skip: 40,
    })
    expect(res).toMatchObject({ total: 7, limit: 20, offset: 40 })
  })

  it('parses formData/fieldsSnapshot to objects and iso-formats createdAt', async () => {
    const { service } = makeService({ rows: [row()] })
    const res = await service.list('a1', 50, 0)
    expect(res.items).toHaveLength(1)
    const it = res.items[0]
    expect(it.formData).toEqual({ name: '张三', phone: '13800138000' })
    expect(it.fieldsSnapshot).toEqual(fields)
    expect(it.schemaHash).toBe(computeSchemaHash(fields))
    expect(it.createdAt).toBe('2026-06-08T00:00:00.000Z')
  })

  it('each record keeps its own snapshot/hash (mixed schemas not collapsed)', async () => {
    const oldFields: ActivityField[] = [{ key: 'name', label: '姓名', type: 'input', required: true }]
    const oldRow = row({
      id: 'app_old',
      fieldsSnapshotJson: JSON.stringify(oldFields),
      schemaHash: computeSchemaHash(oldFields),
      formDataJson: JSON.stringify({ name: '李四' }),
    })
    const { service } = makeService({ rows: [row(), oldRow] })
    const res = await service.list('a1', 50, 0)
    expect(res.items[0].schemaHash).toBe(computeSchemaHash(fields))
    expect(res.items[1].schemaHash).toBe(computeSchemaHash(oldFields))
    expect(res.items[1].fieldsSnapshot).toEqual(oldFields)
    // 当前 hash 仍是活动当前 schema 的 hash（与历史记录的 hash 不同）
    expect(res.currentSchemaHash).toBe(computeSchemaHash(fields))
    expect(res.currentSchemaHash).not.toBe(res.items[1].schemaHash)
  })
})
