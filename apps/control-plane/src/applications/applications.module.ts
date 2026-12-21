import { Module } from '@nestjs/common';
import { AuthSecurityModule } from '../auth/auth-security.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { ApplicationsController, ClientsController } from './applications.controller.js';
import { ApplicationsService } from './applications.service.js';

@Module({
  imports: [AuthSecurityModule, DatabaseModule],
  controllers: [ApplicationsController, ClientsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}
