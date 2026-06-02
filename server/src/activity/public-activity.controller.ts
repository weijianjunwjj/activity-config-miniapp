import { Controller, Get, Param } from '@nestjs/common'
import { ActivityService } from './activity.service'

@Controller('activity') // 全局 prefix 'api' → /api/activity
export class PublicActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.activityService.getForPublic(id)
  }
}
