import type { ActivityField } from './activity'

// 镜像 server GET /admin/activities/:id/applications 响应（三端类型独立维护）。
export interface ApplicationRecord {
  id: string
  mockUserId: string
  formData: Record<string, unknown>
  fieldsSnapshot: ActivityField[] // 每条按自己 snapshot 渲染（§3.2）
  schemaHash: string
  createdAt: string
}

export interface ApplicationsResponse {
  total: number
  limit: number
  offset: number
  currentSchemaHash: string // 活动当前 schema 的 canonical hash（标当前/历史用）
  items: ApplicationRecord[]
}
