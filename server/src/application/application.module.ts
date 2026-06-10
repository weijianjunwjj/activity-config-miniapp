import { Module } from '@nestjs/common'
import { ApplicationController } from './application.controller'
import { ApplicationService } from './application.service'
import { AdminApplicationsController } from './admin-applications.controller'
import { AdminApplicationsService } from './admin-applications.service'

@Module({
  controllers: [ApplicationController, AdminApplicationsController],
  providers: [ApplicationService, AdminApplicationsService],
})
export class ApplicationModule {}
