import { request } from './request'
import type { ActivityConfig, ActivityField, ActivityStatus } from '@/types/activity'

// 写入载荷（create / update 共用；update 走 server PATCH 语义，整体传即可）
export interface ActivityWritePayload {
  title: string
  subtitle?: string
  coverImage?: string
  buttonText: string
  status: ActivityStatus
  fields: ActivityField[]
}

// GET /api/admin/activities — 活动列表（SPEC §4.1）
export function listActivities(): Promise<ActivityConfig[]> {
  return request.get<ActivityConfig[]>('/admin/activities').then((r) => r.data)
}

// GET /api/admin/activities/:id — 活动详情（admin，任意状态）
export function getActivity(id: string): Promise<ActivityConfig> {
  return request.get<ActivityConfig>(`/admin/activities/${id}`).then((r) => r.data)
}

// POST /api/admin/activities — 创建活动
export function createActivity(payload: ActivityWritePayload): Promise<ActivityConfig> {
  return request.post<ActivityConfig>('/admin/activities', payload).then((r) => r.data)
}

// PUT /api/admin/activities/:id — 更新活动
export function updateActivity(
  id: string,
  payload: ActivityWritePayload,
): Promise<ActivityConfig> {
  return request.put<ActivityConfig>(`/admin/activities/${id}`, payload).then((r) => r.data)
}
