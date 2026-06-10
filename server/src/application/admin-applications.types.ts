import type { ActivityField } from '../common/activity-schema.types'

// GET /api/admin/activities/:id/applications 响应契约（SPEC §4.1 / §8.1）。
// 每条记录携带自己的 fieldsSnapshot + schemaHash（§3.2 硬约束：报名记录永远按 snapshot 渲染）。
export interface ApplicationRecord {
  id: string
  mockUserId: string
  formData: Record<string, unknown> // 解析自 formDataJson
  fieldsSnapshot: ActivityField[] // 解析自 fieldsSnapshotJson，保留原序（渲染用）
  schemaHash: string
}

export interface ApplicationRecordWithTime extends ApplicationRecord {
  createdAt: string
}

export interface ApplicationsResponse {
  total: number
  limit: number
  offset: number
  // 活动当前 fieldsJson 的 canonical hash；client 据此标「当前/历史 schema」做字符串比对
  // （hash 只能 server 算，§20.3 / 决策 #10，client 不复制 hash 逻辑）。
  currentSchemaHash: string
  items: ApplicationRecordWithTime[] // createdAt desc
}
