// 镜像 server GET /admin/activities/:id/tracks 响应（三端类型独立维护）。
export type TrackEventType = 'view' | 'click_apply' | 'submit_success' | 'submit_failed'

export interface TrackRecord {
  id: string
  mockUserId: string
  eventType: TrackEventType
  payload: Record<string, unknown> | null
  createdAt: string
}

export interface TracksResponse {
  total: number
  limit: number
  offset: number
  items: TrackRecord[]
}
