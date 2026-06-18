import { Controller, Get, Param } from '@nestjs/common'
import { ActivityService } from './activity.service'

@Controller('activity') // 全局 prefix 'api' → /api/activity
export class PublicActivityController {
  constructor(private readonly activityService: ActivityService) {}

  // demo convenience：无 activityId 兜底入口，返回最新 online 活动（updatedAt desc）。
  // 必须声明在 ':id' 之前，否则 'default' 会被当作 :id 匹配。
  @Get('default')
  getDefault() {
    return this.activityService.getDefaultOnline()
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.activityService.getForPublic(id)
  }
}
