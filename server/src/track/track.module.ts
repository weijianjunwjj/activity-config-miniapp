import { Module } from '@nestjs/common'
import { TrackController } from './track.controller'
import { TrackService } from './track.service'
import { FunnelController } from './funnel.controller'
import { FunnelService } from './funnel.service'
import { AdminTracksController } from './admin-tracks.controller'
import { AdminTracksService } from './admin-tracks.service'

@Module({
  controllers: [TrackController, FunnelController, AdminTracksController],
  providers: [TrackService, FunnelService, AdminTracksService],
})
export class TrackModule {}
