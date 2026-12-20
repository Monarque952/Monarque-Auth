import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnvironment } from './config/environment.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthSecurityModule } from './auth/auth-security.module.js';
import { HealthController } from './health/health.controller.js';
import { HealthService } from './health/health.service.js';
import { ApplicationsModule } from './applications/applications.module.js';
import { IdentitiesModule } from './identities/identities.module.js';
import { OperationsModule } from './operations/operations.module.js';
import { KeycloakModule } from './keycloak/keycloak.module.js';
import { OutboxModule } from './outbox/outbox.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    DatabaseModule,
    AuthSecurityModule,
    ApplicationsModule,
    IdentitiesModule,
    OperationsModule,
    KeycloakModule,
    OutboxModule,
  ],
  controllers: [HealthController],
  providers: [HealthService],
})
export class AppModule {}
