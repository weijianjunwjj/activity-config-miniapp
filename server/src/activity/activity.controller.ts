import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common'
import { ActivityService } from './activity.service'
import { CreateActivityDto } from './dto/create-activity.dto'
import { UpdateActivityDto } from './dto/update-activity.dto'

@Controller('admin/activities') // 全局 prefix 'api' → /api/admin/activities
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Get()
  list() {
    return this.activityService.list()
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.activityService.getForAdmin(id)
  }

  @Post()
  create(@Body() dto: CreateActivityDto) {
    return this.activityService.create(dto)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateActivityDto) {
    return this.activityService.update(id, dto)
  }
}
