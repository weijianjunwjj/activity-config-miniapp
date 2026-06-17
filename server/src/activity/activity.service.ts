import { Injectable, NotFoundException } from '@nestjs/common'
import type { Prisma } from '@prisma/client'
import { PrismaService } from '../common/prisma.service'
import { toDomain, toFieldsJson } from './activity.mapper'
import type { CreateActivityDto } from './dto/create-activity.dto'
import type { UpdateActivityDto } from './dto/update-activity.dto'
import type { ActivityConfig, ActivityField } from '../common/activity-schema.types'

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- admin ----
  async list(): Promise<ActivityConfig[]> {
    const rows = await this.prisma.activity.findMany({ orderBy: { createdAt: 'desc' } })
    return rows.map(toDomain)
  }

  // admin 详情：任何状态都返回（含 draft，供后台编辑）。不存在 → 404。
  async getForAdmin(id: string): Promise<ActivityConfig> {
    const row = await this.prisma.activity.findUnique({ where: { id } })
    if (!row) throw new NotFoundException('activity not found')
    return toDomain(row)
  }

  async create(dto: CreateActivityDto): Promise<ActivityConfig> {
    const row = await this.prisma.activity.create({
      data: {
        title: dto.title,
        subtitle: dto.subtitle,
        coverImage: dto.coverImage,
        buttonText: dto.buttonText,
        status: dto.status ?? 'draft',
        fieldsJson: toFieldsJson(dto.fields as ActivityField[]),
      },
    })
    return toDomain(row)
  }

  // PATCH 语义：只更新传入字段；fields 未传 → 不动 fieldsJson；fields 传入 → 原序 stringify。
  async update(id: string, dto: UpdateActivityDto): Promise<ActivityConfig> {
    const exists = await this.prisma.activity.findUnique({ where: { id } })
    if (!exists) throw new NotFoundException('activity not found')

    const data: Prisma.ActivityUpdateInput = {}
    if (dto.title !== undefined) data.title = dto.title
    if (dto.subtitle !== undefined) data.subtitle = dto.subtitle
    if (dto.coverImage !== undefined) data.coverImage = dto.coverImage
    if (dto.buttonText !== undefined) data.buttonText = dto.buttonText
    if (dto.status !== undefined) data.status = dto.status
    if (dto.fields !== undefined) data.fieldsJson = toFieldsJson(dto.fields as ActivityField[])

    const row = await this.prisma.activity.update({ where: { id }, data })
    return toDomain(row)
  }

  // ---- public（C 端）----
  // 访问控制（§4.3 / 决策 #3）：draft 与不存在都 404（对外不可区分）；online/offline 返回数据。
  async getForPublic(id: string): Promise<ActivityConfig> {
    const row = await this.prisma.activity.findUnique({ where: { id } })
    if (!row || row.status === 'draft') throw new NotFoundException('activity not found')
    return toDomain(row)
  }

  // demo convenience（v0.1.1）：无 activityId 时的本地演示 / 作品展示兜底入口。
  // 固定规则：返回 updatedAt desc 最新的 online 活动；draft 永不暴露、offline 不作为 default；
  // 没有 online 活动 → 404（小程序展示「暂无上线活动」）。
  // 真实入口仍是后台复制小程序路径 / 分享链接 / 扫码，本接口不承载真实业务语义。
  async getDefaultOnline(): Promise<ActivityConfig> {
    const row = await this.prisma.activity.findFirst({
      where: { status: 'online' },
      orderBy: { updatedAt: 'desc' },
    })
    if (!row) throw new NotFoundException('no online activity')
    return toDomain(row)
  }
}
