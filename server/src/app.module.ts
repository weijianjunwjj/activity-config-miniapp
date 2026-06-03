import { Module } from '@nestjs/common'
import { PrismaModule } from './common/prisma.module'
import { ActivityModule } from './activity/activity.module'
import { ApplicationModule } from './application/application.module'

@Module({
  imports: [PrismaModule, ActivityModule, ApplicationModule],
})
export class AppModule {}
