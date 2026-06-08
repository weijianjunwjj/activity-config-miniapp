// admin 端类型（SPEC §3.1）。三端类型独立维护，不抽 shared；
// 与 server/miniapp 的同名类型保持语义一致（修改任一端须三端同步，§20.13）。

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
