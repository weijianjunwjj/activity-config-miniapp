import { Module } from '@nestjs/common'
import { PrismaModule } from './common/prisma.module'
import { ActivityModule } from './activity/activity.module'
import { ApplicationModule } from './application/application.module'
import { TrackModule } from './track/track.module'

@Module({
  imports: [PrismaModule, ActivityModule, ApplicationModule, TrackModule],
})
export class AppModule {}
