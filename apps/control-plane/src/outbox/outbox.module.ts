import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseModule, DATABASE_POOL, type DatabasePool } from '../database/database.module.js';
import { KeycloakModule } from '../keycloak/keycloak.module.js';
import { KeycloakAdminClient } from '../keycloak/keycloak-admin.client.js';
import { OutboxWorker } from './outbox.worker.js';

@Module({
  imports: [DatabaseModule, KeycloakModule],
  providers: [{
    provide: OutboxWorker,
    inject: [DATABASE_POOL, KeycloakAdminClient, ConfigService],
    useFactory: (pool: DatabasePool, keycloak: KeycloakAdminClient, config: ConfigService) => new OutboxWorker(
      pool,
      keycloak,
      config.get<boolean>('OUTBOX_WORKER_ENABLED') ?? false,
      config.get<number>('OUTBOX_WORKER_POLL_MS') ?? 5_000,
    ),
  }],
})
export class OutboxModule {}
