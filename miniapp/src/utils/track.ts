import { request } from './request'
import { getMockUserId } from './userId'
import type { TrackEventType } from '../types/activity'

// 埋点上报封装（POST /api/track）。mockUserId 统一从 userId.ts 取（§5.2）。
// fire-and-forget：不阻塞页面，失败静默（埋点丢失不影响用户体验）。
export function track(
  eventType: TrackEventType,
  opts: { activityId: string; payload?: Record<string, unknown> },
): void {
  const body: Record<string, unknown> = {
    activityId: opts.activityId,
    mockUserId: getMockUserId(),
    eventType,
  }
  if (opts.payload !== undefined) body.payload = opts.payload

  // 不 await，不处理返回（采集端宽松）
  void request({ url: '/track', method: 'POST', data: body })
}
