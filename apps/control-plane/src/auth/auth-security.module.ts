import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet } from 'jose';
import { DatabaseModule } from '../database/database.module.js';
import { AccessTokenVerifier } from './access-token-verifier.js';
import { AccessTokenGuard, ScopeGuard } from './auth-guards.js';
import { ActorStatusService } from './actor-status.service.js';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: AccessTokenVerifier,
      inject: [ConfigService],
      useFactory: (config: ConfigService): AccessTokenVerifier => {
        const issuer = config.get<string>('KEYCLOAK_ISSUER') ?? null;
        const audience = config.get<string>('AUTH_CONTROL_AUDIENCE') ?? null;
        const jwks = issuer
          ? createRemoteJWKSet(
              new URL(`${issuer.replace(/\/+$/, '')}/protocol/openid-connect/certs`),
              {
                cacheMaxAge: 300_000,
                cooldownDuration: 30_000,
                timeoutDuration: 5_000,
              },
            )
          : null;

        return new AccessTokenVerifier(issuer, audience, jwks);
      },
    },
    ActorStatusService,
    AccessTokenGuard,
    ScopeGuard,
  ],
  exports: [AccessTokenGuard, ScopeGuard, AccessTokenVerifier, ActorStatusService],
})
export class AuthSecurityModule {}
