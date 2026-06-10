import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../common/prisma.service'
import type { TrackEventType } from './dto/create-track.dto'
import type { TrackRecord, TracksResponse } from './admin-tracks.types'

@Injectable()
export class AdminTracksService {
  constructor(private readonly prisma: PrismaService) {}

  // GET /api/admin/activities/:id/tracks —— 埋点流水（时间线，分页）
  async list(activityId: string, limit: number, offset: number): Promise<TracksResponse> {
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } })
    if (!activity) throw new NotFoundException('activity not found')

    const [total, rows] = await Promise.all([
      this.prisma.trackEvent.count({ where: { activityId } }),
      this.prisma.trackEvent.findMany({
        where: { activityId },
        // createdAt desc + id desc 稳定 tiebreak（二审 #1）：同时间记录顺序确定，offset 分页不重不漏。
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
      }),
    ])

    const items: TrackRecord[] = rows.map((r) => ({
      id: r.id,
      mockUserId: r.mockUserId,
      eventType: r.eventType as TrackEventType,
      payload: parsePayload(r.payloadJson),
      createdAt: r.createdAt.toISOString(),
    }))

    return { total, limit, offset, items }
  }
}

// payload 防御性解析（二审 #2）：NULL / 非法 JSON / 数组 / 非对象 一律 null，
// 单条坏数据不致整接口 500（与 funnel 对 payloadJson 的处理一致）。
function parsePayload(payloadJson: string | null): Record<string, unknown> | null {
  if (!payloadJson) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(payloadJson)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  return parsed as Record<string, unknown>
}
