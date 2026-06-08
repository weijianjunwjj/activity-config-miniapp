import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../common/prisma.service'
import type { TrackEventType } from './dto/create-track.dto'
import type { FunnelFailureReason, FunnelResult } from './funnel.types'

const TOP_FAILURE_REASONS = 5

@Injectable()
export class FunnelService {
  constructor(private readonly prisma: PrismaService) {}

  // GET /api/admin/activities/:id/funnel
  async getFunnel(activityId: string): Promise<FunnelResult> {
    // 活动不存在 → 404，对齐 ActivityService.getForAdmin（admin 接口统一 not-found 语义）。
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } })
    if (!activity) throw new NotFoundException('activity not found')

    // UV 去重键固定 = activityId + mockUserId + eventType（§4.2 / §20.4）。
    // 每个 eventType 单独 COUNT(DISTINCT mockUserId)，不掺 createdAt / payload 维度。
    const [viewUV, clickApplyUV, submitSuccessUV, submitFailedUV] = await Promise.all([
      this.countUV(activityId, 'view'),
      this.countUV(activityId, 'click_apply'),
      this.countUV(activityId, 'submit_success'),
      this.countUV(activityId, 'submit_failed'),
    ])

    // 转化率（§4.2）：分母用 Math.max(_, 1) 防 0 除。
    const clickRate = clickApplyUV / Math.max(viewUV, 1)
    const submitRate = submitSuccessUV / Math.max(clickApplyUV, 1)
    const failRate = submitFailedUV / Math.max(clickApplyUV, 1)

    const failureReasons = await this.topFailureReasons(activityId)

    return {
      viewUV,
      clickApplyUV,
      submitSuccessUV,
      submitFailedUV,
      clickRate,
      submitRate,
      failRate,
      failureReasons,
    }
  }

  // COUNT(DISTINCT mockUserId)：用 groupBy 走 @@index([activityId, eventType, mockUserId])，
  // 分组数即去重 UV。where 仅含 activityId + eventType，去重维度只有 mockUserId。
  private async countUV(activityId: string, eventType: TrackEventType): Promise<number> {
    const groups = await this.prisma.trackEvent.groupBy({
      by: ['mockUserId'],
      where: { activityId, eventType },
    })
    return groups.length
  }

  // 失败原因分布（§4.2）：按事件计数（非 UV 去重）分组，取 Top 5。
  // funnel 侧对 payloadJson 做防御性解析：null / 非法 JSON / 空 reason 一律跳过，
  // 不让脏数据进分组（track service 已把关写入，这里是读侧二道防线）。
  private async topFailureReasons(activityId: string): Promise<FunnelFailureReason[]> {
    const rows = await this.prisma.trackEvent.findMany({
      where: { activityId, eventType: 'submit_failed' },
      select: { payloadJson: true },
    })

    const counts = new Map<string, number>()
    for (const row of rows) {
      const reason = extractReason(row.payloadJson)
      if (reason === null) continue
      counts.set(reason, (counts.get(reason) ?? 0) + 1)
    }

    return [...counts.entries()]
      .map(([reason, count]) => ({ reason, count }))
      // count 降序；同 count 按 reason 字典序，保证输出稳定可测。
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
      .slice(0, TOP_FAILURE_REASONS)
  }
}

function extractReason(payloadJson: string | null): string | null {
  if (!payloadJson) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(payloadJson)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null) return null
  const reason = (parsed as Record<string, unknown>).reason
  if (typeof reason !== 'string' || reason.trim() === '') return null
  return reason
}
