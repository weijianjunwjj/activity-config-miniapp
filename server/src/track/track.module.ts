import { Module } from '@nestjs/common'
import { TrackController } from './track.controller'
import { TrackService } from './track.service'
import { FunnelController } from './funnel.controller'
import { FunnelService } from './funnel.service'

@Module({
  controllers: [TrackController, FunnelController],
  providers: [TrackService, FunnelService],
})
export class TrackModule {}
