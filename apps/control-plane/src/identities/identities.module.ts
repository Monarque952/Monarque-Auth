import { Module } from '@nestjs/common';
import { AuthSecurityModule } from '../auth/auth-security.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { KeycloakModule } from '../keycloak/keycloak.module.js';
import { IdentitiesController } from './identities.controller.js';
import { IdentitiesService } from './identities.service.js';

@Module({
  imports: [AuthSecurityModule, DatabaseModule, KeycloakModule],
  controllers: [IdentitiesController],
  providers: [IdentitiesService],
})
export class IdentitiesModule {}
