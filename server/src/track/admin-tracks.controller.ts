import { Controller, Get, Param, Query } from '@nestjs/common'
import { AdminTracksService } from './admin-tracks.service'
import { ListTracksQueryDto } from './dto/list-tracks-query.dto'

// admin 埋点流水读接口。挂 admin/activities（与 Activity/Funnel/AdminApplications 同前缀，
// :id/tracks 路径深度不同不冲突）。默认分页 limit=50, offset=0（§5.4）。
@Controller('admin/activities') // 全局 prefix 'api' → /api/admin/activities/:id/tracks
export class AdminTracksController {
  constructor(private readonly adminTracks: AdminTracksService) {}

  @Get(':id/tracks')
  list(@Param('id') id: string, @Query() q: ListTracksQueryDto) {
    return this.adminTracks.list(id, q.limit ?? 50, q.offset ?? 0)
  }
}
