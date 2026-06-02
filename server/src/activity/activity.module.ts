import { Module } from '@nestjs/common'
import { ActivityController } from './activity.controller'
import { PublicActivityController } from './public-activity.controller'
import { ActivityService } from './activity.service'

@Module({
  controllers: [ActivityController, PublicActivityController],
  providers: [ActivityService],
})
export class ActivityModule {}
