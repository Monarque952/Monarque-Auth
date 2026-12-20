import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KeycloakAdminClient } from './keycloak-admin.client.js';

@Module({
  providers: [{
    provide: KeycloakAdminClient,
    inject: [ConfigService],
    useFactory: (config: ConfigService) => new KeycloakAdminClient({
      issuer: config.get<string>('KEYCLOAK_ISSUER') ?? null,
      clientId: config.get<string>('KEYCLOAK_ADMIN_CLIENT_ID') ?? null,
      clientSecret: config.get<string>('KEYCLOAK_ADMIN_CLIENT_SECRET') ?? null,
    }),
  }],
  exports: [KeycloakAdminClient],
})
export class KeycloakModule {}
