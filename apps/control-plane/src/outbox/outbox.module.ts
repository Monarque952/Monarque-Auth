import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseModule, DATABASE_POOL, type DatabasePool } from '../database/database.module.js';
import { KeycloakModule } from '../keycloak/keycloak.module.js';
import { KeycloakAdminClient } from '../keycloak/keycloak-admin.client.js';
import { OAuthClientSecretStore } from '../secrets/oauth-client-secret.store.js';
import { OutboxWorker } from './outbox.worker.js';

@Module({
  imports: [DatabaseModule, KeycloakModule],
  providers: [OAuthClientSecretStore, {
    provide: OutboxWorker,
    inject: [DATABASE_POOL, KeycloakAdminClient, ConfigService, OAuthClientSecretStore],
    useFactory: (pool: DatabasePool, keycloak: KeycloakAdminClient, config: ConfigService, secretStore: OAuthClientSecretStore) => new OutboxWorker(
      pool,
      keycloak,
      config.get<boolean>('OUTBOX_WORKER_ENABLED') ?? false,
      config.get<number>('OUTBOX_WORKER_POLL_MS') ?? 5_000,
      secretStore,
    ),
  }],
})
export class OutboxModule {}
