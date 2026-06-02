import { Module } from '@nestjs/common'
import { PrismaModule } from './common/prisma.module'
import { ActivityModule } from './activity/activity.module'

@Module({
  imports: [PrismaModule, ActivityModule],
})
export class AppModule {}
