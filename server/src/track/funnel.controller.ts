import { Controller, Get, Param } from '@nestjs/common'
import { FunnelService } from './funnel.service'

// 路由属 admin/activities 资源族（§4.1），但聚合源是 track_events，故 service 落在 track 模块。
// 与 ActivityController 同前缀不冲突：:id（GET）与 :id/funnel（GET）路径深度不同。
@Controller('admin/activities') // 全局 prefix 'api' → /api/admin/activities/:id/funnel
export class FunnelController {
  constructor(private readonly funnelService: FunnelService) {}

  @Get(':id/funnel')
  getFunnel(@Param('id') id: string) {
    return this.funnelService.getFunnel(id)
  }
}
