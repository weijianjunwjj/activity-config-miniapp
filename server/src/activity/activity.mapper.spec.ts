import { toDomain, toFieldsJson } from './activity.mapper'
import type { Activity } from '@prisma/client'
import type { ActivityField } from '../common/activity-schema.types'

describe('activity.mapper', () => {
  const fields: ActivityField[] = [
    { key: 'name', label: '姓名', type: 'input', required: true },
    { key: 'city', label: '城市', type: 'select', required: false, options: ['北京', '上海'] },
  ]

  const row: Activity = {
    id: 'c1',
    title: '活动A',
    subtitle: null,
    coverImage: null,
    status: 'online',
    buttonText: '报名',
    fieldsJson: JSON.stringify(fields),
    createdAt: new Date('2026-06-02T22:00:00.000Z'),
    updatedAt: new Date('2026-06-02T22:30:00.000Z'),
  }

  it('round-trips fields preserving order', () => {
    expect(toDomain(row).fields).toEqual(fields)
  })

  it('maps null subtitle/coverImage to undefined', () => {
    const d = toDomain(row)
    expect(d.subtitle).toBeUndefined()
    expect(d.coverImage).toBeUndefined()
  })

  it('converts Date columns to ISO strings', () => {
    const d = toDomain(row)
    expect(d.createdAt).toBe('2026-06-02T22:00:00.000Z')
    expect(d.updatedAt).toBe('2026-06-02T22:30:00.000Z')
  })

  it('toFieldsJson outputs raw JSON.stringify (no key sort, no normalize)', () => {
    expect(toFieldsJson(fields)).toBe(JSON.stringify(fields))
  })
})
