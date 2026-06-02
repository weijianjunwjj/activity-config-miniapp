import { computeSchemaHash } from './schema-hash'
import type { ActivityField } from './activity-schema.types'

describe('computeSchemaHash', () => {
  const nameField: ActivityField = { key: 'name', label: '姓名', type: 'input', required: true }
  const phoneField: ActivityField = { key: 'phone', label: '手机号', type: 'phone', required: true }
  const cityField: ActivityField = {
    key: 'city',
    label: '城市',
    type: 'select',
    required: false,
    options: ['北京', '上海'],
  }

  // 反例 1（§3.3）：field 内键书写顺序不同 → 同 hash
  it('is invariant to field key write order', () => {
    expect(computeSchemaHash([{ key: 'name', label: '姓名', type: 'input', required: true }])).toBe(
      computeSchemaHash([
        { label: '姓名', required: true, type: 'input', key: 'name' } as ActivityField,
      ]),
    )
  })

  // 反例 2（§3.3）：fields 数组顺序不同 → 不同 hash
  it('is sensitive to fields array order', () => {
    expect(computeSchemaHash([nameField, phoneField, cityField])).not.toBe(
      computeSchemaHash([phoneField, nameField, cityField]),
    )
  })

  // 反例 3（§3.3）：options 数组顺序不同 → 不同 hash
  it('is sensitive to options array order', () => {
    expect(computeSchemaHash([{ ...cityField, options: ['北京', '上海'] }])).not.toBe(
      computeSchemaHash([{ ...cityField, options: ['上海', '北京'] }]),
    )
  })

  it('omits undefined fields (placeholder:undefined === absent)', () => {
    expect(computeSchemaHash([{ ...nameField, placeholder: undefined }])).toBe(
      computeSchemaHash([nameField]),
    )
  })

  it('returns a 16-char lowercase hex string', () => {
    const hash = computeSchemaHash([nameField])
    expect(hash).toHaveLength(16)
    expect(hash).toMatch(/^[0-9a-f]{16}$/)
  })

  it('is deterministic across calls', () => {
    expect(computeSchemaHash([nameField, cityField])).toBe(
      computeSchemaHash([nameField, cityField]),
    )
  })

  // 锁行为：空数组是"存在的值"，不在"空值省略"范围 → 与缺省 options 不同 hash
  it('distinguishes empty options array from absent options', () => {
    const withEmpty: ActivityField = {
      key: 'city',
      label: '城市',
      type: 'select',
      required: false,
      options: [],
    }
    const withoutOptions: ActivityField = {
      key: 'city',
      label: '城市',
      type: 'select',
      required: false,
    }
    expect(computeSchemaHash([withEmpty])).not.toBe(computeSchemaHash([withoutOptions]))
  })
})
