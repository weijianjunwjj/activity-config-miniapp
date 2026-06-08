import { request } from './request'
import type { ActivityConfig } from '@/types/activity'

// GET /api/admin/activities — 活动列表（SPEC §4.1）
export function listActivities(): Promise<ActivityConfig[]> {
  return request.get<ActivityConfig[]>('/admin/activities').then((r) => r.data)
}
