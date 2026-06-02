import { validateFormData, pickSchemaFields } from './schema-validator'
import type { ActivityField } from './activity-schema.types'

describe('validateFormData', () => {
  const fields: ActivityField[] = [
    { key: 'name', label: '姓名', type: 'input', required: true },
    { key: 'phone', label: '手机号', type: 'phone', required: true },
    { key: 'city', label: '城市', type: 'select', required: false, options: ['北京', '上海'] },
    { key: 'note', label: '备注', type: 'textarea', required: false },
  ]

  it('passes valid form data', () => {
    expect(validateFormData(fields, { name: '张三', phone: '13800138000', city: '北京' })).toEqual({
      valid: true,
    })
  })

  it('fails missing required field', () => {
    expect(validateFormData(fields, { phone: '13800138000' })).toEqual({
      valid: false,
      reason: 'missing_required',
      fieldKey: 'name',
    })
  })

  it('treats whitespace-only required string as missing', () => {
    expect(validateFormData(fields, { name: '   ', phone: '13800138000' })).toEqual({
      valid: false,
      reason: 'missing_required',
      fieldKey: 'name',
    })
  })

  it('fails invalid phone (trimmed before test)', () => {
    expect(validateFormData(fields, { name: '张三', phone: '123' })).toEqual({
      valid: false,
      reason: 'invalid_type',
      fieldKey: 'phone',
    })
  })

  it('accepts phone with surrounding whitespace', () => {
    expect(validateFormData(fields, { name: '张三', phone: '  13800138000  ' })).toEqual({
      valid: true,
    })
  })

  it('fails select value not in options', () => {
    expect(
      validateFormData(fields, { name: '张三', phone: '13800138000', city: '广州' }),
    ).toEqual({ valid: false, reason: 'invalid_option', fieldKey: 'city' })
  })

  it('skips type check for empty optional field', () => {
    expect(validateFormData(fields, { name: '张三', phone: '13800138000', city: '' })).toEqual({
      valid: true,
    })
  })

  it('ignores extra keys not in schema', () => {
    expect(validateFormData(fields, { name: '张三', phone: '13800138000', extra: 'x' })).toEqual({
      valid: true,
    })
  })
})

describe('pickSchemaFields', () => {
  const fields: ActivityField[] = [
    { key: 'name', label: '姓名', type: 'input', required: true },
    { key: 'phone', label: '手机号', type: 'phone', required: true },
  ]

  it('keeps only schema fields and drops extras', () => {
    expect(
      pickSchemaFields(fields, { name: '张三', phone: '13800138000', extra: 'x', evil: 1 }),
    ).toEqual({ name: '张三', phone: '13800138000' })
  })

  it('trims phone before writing', () => {
    expect(pickSchemaFields(fields, { name: '张三', phone: '  13800138000  ' })).toEqual({
      name: '张三',
      phone: '13800138000',
    })
  })

  it('does not trim non-phone fields', () => {
    expect(pickSchemaFields(fields, { name: '  张三  ', phone: '13800138000' })).toEqual({
      name: '  张三  ',
      phone: '13800138000',
    })
  })

  it('outputs keys in fields order regardless of formData order', () => {
    expect(JSON.stringify(pickSchemaFields(fields, { phone: '13800138000', name: '张三' }))).toBe(
      '{"name":"张三","phone":"13800138000"}',
    )
  })

  it('omits fields absent from formData (no undefined padding)', () => {
    expect(pickSchemaFields(fields, { name: '张三' })).toEqual({ name: '张三' })
  })
})
