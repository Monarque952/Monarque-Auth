import { Body, Controller, Headers, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { AccessTokenGuard, CurrentPrincipal, RequireScopes, RequireStepUp, ScopeGuard } from '../auth/auth-guards.js';
import type { AuthenticatedPrincipal } from '../auth/access-token-verifier.js';
import { IdentitiesService } from './identities.service.js';

@Controller('identities')
@UseGuards(AccessTokenGuard, ScopeGuard)
@RequireScopes('auth:control:read')
export class IdentitiesController {
  constructor(private readonly identities: IdentitiesService) {}

  @Get()
  list(@Query('limit') limit?: string, @Query('cursor') cursor?: string) {
    return this.identities.list(limit, cursor);
  }

  @Post()
  @HttpCode(202)
  @RequireScopes('auth:control:write')
  @RequireStepUp()
  provision(
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.identities.provision(body, principal, idempotencyKey, correlationId);
  }

  @Get(':identityId')
  get(@Param('identityId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.identities.get(id);
  }

  @Post(':identityId/suspend')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  suspend(@Param('identityId', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: unknown, @CurrentPrincipal() principal: AuthenticatedPrincipal, @Headers('idempotency-key') idempotencyKey?: string, @Headers('x-correlation-id') correlationId?: string) {
    return this.identities.transition(id, 'suspend', body, principal, idempotencyKey, correlationId);
  }

  @Post(':identityId/restore')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  restore(@Param('identityId', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: unknown, @CurrentPrincipal() principal: AuthenticatedPrincipal, @Headers('idempotency-key') idempotencyKey?: string, @Headers('x-correlation-id') correlationId?: string) {
    return this.identities.transition(id, 'restore', body, principal, idempotencyKey, correlationId);
  }

  @Post(':identityId/revoke-sessions')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  revokeSessions(@Param('identityId', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: unknown, @CurrentPrincipal() principal: AuthenticatedPrincipal, @Headers('idempotency-key') idempotencyKey?: string, @Headers('x-correlation-id') correlationId?: string) {
    return this.identities.transition(id, 'revoke_sessions', body, principal, idempotencyKey, correlationId);
  }
}
