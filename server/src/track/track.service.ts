import { BadRequestException, Injectable } from '@nestjs/common'
import { PrismaService } from '../common/prisma.service'
import type { CreateTrackDto } from './dto/create-track.dto'

@Injectable()
export class TrackService {
  constructor(private readonly prisma: PrismaService) {}

  // POST /api/track。宽松采集：不校验 activityId 存在/活动状态。
  async track(dto: CreateTrackDto): Promise<{ id: string }> {
    // submit_failed 必须带非空 string payload.reason（保护 Step 9 漏斗 failureReasons 分组源）。
    // 这是业务规则非结构规则，放 service 层；400 不带 reason 字段，避免与漏斗 reason 混。
    if (dto.eventType === 'submit_failed') {
      const reason = dto.payload?.reason
      if (typeof reason !== 'string' || reason.trim() === '') {
        throw new BadRequestException({ message: 'submit_failed event requires payload.reason' })
      }
    }

    // payload 三态：未传 → null；已传 → stringify（不二次加工内部结构）
    const payloadJson = dto.payload === undefined ? null : JSON.stringify(dto.payload)

    const created = await this.prisma.trackEvent.create({
      data: {
        activityId: dto.activityId,
        mockUserId: dto.mockUserId,
        eventType: dto.eventType,
        payloadJson,
      },
    })

    return { id: created.id }
  }
}
