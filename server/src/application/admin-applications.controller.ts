import { Controller, Get, Param, Query } from '@nestjs/common'
import { AdminApplicationsService } from './admin-applications.service'
import { ListApplicationsQueryDto } from './dto/list-applications-query.dto'

// admin 报名记录读接口。挂 admin/activities（与 ActivityController/FunnelController 同前缀，
// :id/applications 路径深度不同不冲突）。默认分页 limit=50, offset=0（§5.4）。
@Controller('admin/activities') // 全局 prefix 'api' → /api/admin/activities/:id/applications
export class AdminApplicationsController {
  constructor(private readonly adminApplications: AdminApplicationsService) {}

  @Get(':id/applications')
  list(@Param('id') id: string, @Query() q: ListApplicationsQueryDto) {
    return this.adminApplications.list(id, q.limit ?? 50, q.offset ?? 0)
  }
}
