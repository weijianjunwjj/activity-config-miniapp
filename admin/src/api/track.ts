import { request } from './request'
import type { TracksResponse } from '@/types/track'

// GET /api/admin/activities/:id/tracks（埋点流水，分页默认 limit=50,offset=0）
export function listTracks(
  activityId: string,
  params: { limit?: number; offset?: number } = {},
): Promise<TracksResponse> {
  return request
    .get<TracksResponse>(`/admin/activities/${activityId}/tracks`, { params })
    .then((r) => r.data)
}
