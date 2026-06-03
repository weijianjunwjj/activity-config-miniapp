import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../common/prisma.service'
import { computeSchemaHash } from '../common/schema-hash'
import { validateFormData, pickSchemaFields } from '../common/schema-validator'
import type { ActivityField } from '../common/activity-schema.types'
import type { CreateApplicationDto } from './dto/create-application.dto'

@Injectable()
export class ApplicationService {
  constructor(private readonly prisma: PrismaService) {}

  // POST /api/activity/:id/apply
  // 准入：不存在/draft → 404；offline → 400 activity_offline；online → 校验后写入。
  async apply(activityId: string, dto: CreateApplicationDto): Promise<{ id: string }> {
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } })

    // draft 与不存在不可区分（与 public GET 一致，决策 #3）
    if (!activity || activity.status === 'draft') {
      throw new NotFoundException('activity not found')
    }
    // offline：活动已结束，不收报名。activity_offline 是状态准入 reason，非字段校验 reason。
    if (activity.status === 'offline') {
      throw new BadRequestException({ reason: 'activity_offline', message: '活动已结束' })
    }

    // 服务端用当前 fieldsJson 二次校验（数据完整性底座，绝不信前端传的 schema，§5.5）
    const fields = JSON.parse(activity.fieldsJson) as ActivityField[]
    const result = validateFormData(fields, dto.formData)
    if (!result.valid) {
      throw new BadRequestException({ reason: result.reason, fieldKey: result.fieldKey })
    }

    // 三件套：snapshot 逐字（渲染用）/ hash canonical（分组用）/ formDataJson 过滤+phone trim
    const created = await this.prisma.application.create({
      data: {
        activityId: activity.id,
        mockUserId: dto.mockUserId,
        formDataJson: JSON.stringify(pickSchemaFields(fields, dto.formData)),
        fieldsSnapshotJson: activity.fieldsJson,
        schemaHash: computeSchemaHash(fields),
      },
    })

    return { id: created.id }
  }
}
