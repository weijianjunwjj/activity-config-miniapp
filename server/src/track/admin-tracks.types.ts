import type { TrackEventType } from './dto/create-track.dto'

// GET /api/admin/activities/:id/tracks 响应契约（SPEC §4.1，二审细化）。
export interface TrackRecord {
  id: string
  mockUserId: string
  eventType: TrackEventType
  payload: Record<string, unknown> | null // 解析自 payloadJson，防御性：异常一律 null
  createdAt: string // ISO 8601 UTC
}

export interface TracksResponse {
  total: number
  limit: number
  offset: number
  items: TrackRecord[] // createdAt desc, id desc（稳定 tiebreak）
}
