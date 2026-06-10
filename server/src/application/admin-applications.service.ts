import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../common/prisma.service'
import { computeSchemaHash } from '../common/schema-hash'
import type { ActivityField } from '../common/activity-schema.types'
import type { ApplicationsResponse, ApplicationRecordWithTime } from './admin-applications.types'

@Injectable()
export class AdminApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  // GET /api/admin/activities/:id/applications
  async list(activityId: string, limit: number, offset: number): Promise<ApplicationsResponse> {
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } })
    if (!activity) throw new NotFoundException('activity not found')

    // 当前 schema 的 canonical hash（client 据此标「当前/历史」做字符串比对，§20.3）。
    const currentSchemaHash = computeSchemaHash(JSON.parse(activity.fieldsJson) as ActivityField[])

    const [total, rows] = await Promise.all([
      this.prisma.application.count({ where: { activityId } }),
      this.prisma.application.findMany({
        where: { activityId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
    ])

    // 每条按自己的 snapshot/hash 输出（§3.2 硬约束），不掺活动当前 schema。
    const items: ApplicationRecordWithTime[] = rows.map((r) => ({
      id: r.id,
      mockUserId: r.mockUserId,
      formData: JSON.parse(r.formDataJson) as Record<string, unknown>,
      fieldsSnapshot: JSON.parse(r.fieldsSnapshotJson) as ActivityField[],
      schemaHash: r.schemaHash,
      createdAt: r.createdAt.toISOString(),
    }))

    return { total, limit, offset, currentSchemaHash, items }
  }
}
