import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common'
import { ApplicationService } from './application.service'
import { CreateApplicationDto } from './dto/create-application.dto'

@Controller('activity') // 全局 prefix 'api' → /api/activity/:id/apply
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Post(':id/apply')
  @HttpCode(201)
  apply(@Param('id') id: string, @Body() dto: CreateApplicationDto) {
    return this.applicationService.apply(id, dto)
  }
}
