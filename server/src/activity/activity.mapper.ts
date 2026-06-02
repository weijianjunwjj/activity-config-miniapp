import type { Activity } from '@prisma/client'
import type { ActivityConfig, ActivityField, ActivityStatus } from '../common/activity-schema.types'

// Prisma row → domain。fields 由 fieldsJson 解析；null 列映射成 undefined（domain 用 string?）；时间转 ISO。
export function toDomain(row: Activity): ActivityConfig {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    coverImage: row.coverImage ?? undefined,
    status: row.status as ActivityStatus,
    buttonText: row.buttonText,
    fields: JSON.parse(row.fieldsJson) as ActivityField[],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

// fields → 存储字符串。原序保存（不 normalize——normalize 只为 hash，存储保原始书写）。
export function toFieldsJson(fields: ActivityField[]): string {
  return JSON.stringify(fields)
}
