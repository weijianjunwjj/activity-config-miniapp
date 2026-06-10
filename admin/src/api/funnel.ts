import { request } from './request'
import type { FunnelResult } from '@/types/funnel'

// GET /api/admin/activities/:id/funnel
export function getFunnel(activityId: string): Promise<FunnelResult> {
  return request.get<FunnelResult>(`/admin/activities/${activityId}/funnel`).then((r) => r.data)
}
