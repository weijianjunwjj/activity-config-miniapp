import type { ActivityField } from './activity-schema.types'

// 低基数 reason：直接喂漏斗 failureReasons 分组（§4.2），禁止嵌入字段值
export type ValidationFailureReason = 'missing_required' | 'invalid_type' | 'invalid_option'

export type ValidationResult =
  | { valid: true }
  | { valid: false; reason: ValidationFailureReason; fieldKey: string } // fieldKey 给 400 响应展示，不进漏斗分组

const PHONE_RE = /^1[3-9]\d{9}$/

function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim() === ''
  return false
}

// 纯函数：不抛异常、不依赖 Nest/db。调用方（Step 3 application service）把 valid:false 映射成 400。
export function validateFormData(
  fields: ActivityField[],
  formData: Record<string, unknown>,
): ValidationResult {
  for (const field of fields) {
    const raw = formData[field.key]
    const empty = isEmpty(raw)

    if (field.required && empty) {
      return { valid: false, reason: 'missing_required', fieldKey: field.key }
    }
    if (empty) continue // 非必填且为空：跳过类型校验

    switch (field.type) {
      case 'input':
      case 'textarea':
        if (typeof raw !== 'string') {
          return { valid: false, reason: 'invalid_type', fieldKey: field.key }
        }
        break
      case 'phone':
        if (typeof raw !== 'string' || !PHONE_RE.test(raw.trim())) {
          return { valid: false, reason: 'invalid_type', fieldKey: field.key }
        }
        break
      case 'select': {
        if (typeof raw !== 'string') {
          return { valid: false, reason: 'invalid_type', fieldKey: field.key }
        }
        const options = field.options ?? []
        if (!options.includes(raw)) {
          return { valid: false, reason: 'invalid_option', fieldKey: field.key }
        }
        break
      }
    }
  }
  return { valid: true }
}

// 写入 formDataJson 前只保留 schema 内字段，丢弃多余 key；phone 去前后空格。
// 按 fields 顺序遍历，使 formDataJson 输出顺序稳定。Step 3 写库前调用。
export function pickSchemaFields(
  fields: ActivityField[],
  formData: Record<string, unknown>,
): Record<string, unknown> {
  const picked: Record<string, unknown> = {}
  for (const field of fields) {
    if (!(field.key in formData)) continue
    const value = formData[field.key]
    // validator 接受带空格的 phone，但 formDataJson 不保存带空格手机号
    if (field.type === 'phone' && typeof value === 'string') {
      picked[field.key] = value.trim()
    } else {
      picked[field.key] = value
    }
  }
  return picked
}
