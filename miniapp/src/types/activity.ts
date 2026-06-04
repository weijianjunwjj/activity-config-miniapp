// server 端 schema 协议镜像；三端类型独立维护，不 import server（§2.2 不抽 shared / §20-13）
// 权威源在 server/src/common/activity-schema.types.ts，此处保持字面一致。
export type ActivityStatus = 'draft' | 'online' | 'offline'

export type ActivityFieldType = 'input' | 'phone' | 'select' | 'textarea'

export interface ActivityField {
  key: string
  label: string
  type: ActivityFieldType
  required: boolean
  placeholder?: string
  options?: string[] // 仅 select 使用
}

export interface ActivityConfig {
  id: string
  title: string
  subtitle?: string
  coverImage?: string
  status: ActivityStatus
  buttonText: string
  fields: ActivityField[]
  createdAt: string
  updatedAt: string
}

// track 事件类型镜像（server CreateTrackDto 的 eventType）
export type TrackEventType = 'view' | 'click_apply' | 'submit_success' | 'submit_failed'
