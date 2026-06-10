import { request } from './request'
import type { ApplicationsResponse } from '@/types/application'

// GET /api/admin/activities/:id/applications（分页默认 limit=50, offset=0）
export function listApplications(
  activityId: string,
  params: { limit?: number; offset?: number } = {},
): Promise<ApplicationsResponse> {
  return request
    .get<ApplicationsResponse>(`/admin/activities/${activityId}/applications`, { params })
    .then((r) => r.data)
}
