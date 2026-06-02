// server 端 schema 协议镜像；三端类型独立维护，最终协议以 docs/schema.md 为准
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
