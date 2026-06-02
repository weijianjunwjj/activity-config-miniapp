import { createHash } from 'node:crypto'
import type { ActivityField } from './activity-schema.types'

// 规则四要素（SPEC §3.3 / §20-3）：
//   fields 数组保留原序 | field 内键字典序 | options 保留原序 | undefined/null 省略
function normalizeField(field: ActivityField): Record<string, unknown> {
  const sortedKeys = Object.keys(field).sort()
  const normalized: Record<string, unknown> = {}

  for (const key of sortedKeys) {
    const value = (field as unknown as Record<string, unknown>)[key]

    if (value === undefined || value === null) continue

    if (key === 'options' && Array.isArray(value)) {
      normalized[key] = [...value] // options 保留原序
      continue
    }

    normalized[key] = value
  }

  return normalized
}

function stableStringify(fields: ActivityField[]): string {
  return JSON.stringify(fields.map(normalizeField)) // fields 数组不排序
}

export function computeSchemaHash(fields: ActivityField[]): string {
  return createHash('sha256').update(stableStringify(fields)).digest('hex').slice(0, 16)
}
