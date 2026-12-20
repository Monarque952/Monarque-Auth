import { Module } from '@nestjs/common';
import { AuthSecurityModule } from '../auth/auth-security.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { AuditController, OperationsController } from './operations.controller.js';
import { AuditService, OperationsService } from './operations.service.js';

@Module({
  imports: [AuthSecurityModule, DatabaseModule],
  controllers: [OperationsController, AuditController],
  providers: [OperationsService, AuditService],
})
export class OperationsModule {}
