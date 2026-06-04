import { Body, Controller, HttpCode, Post } from '@nestjs/common'
import { TrackService } from './track.service'
import { CreateTrackDto } from './dto/create-track.dto'

@Controller('track') // 全局 prefix 'api' → /api/track
export class TrackController {
  constructor(private readonly trackService: TrackService) {}

  @Post()
  @HttpCode(201)
  track(@Body() dto: CreateTrackDto) {
    return this.trackService.track(dto)
  }
}
