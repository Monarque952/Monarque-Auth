import {
  Controller,
  Body,
  Headers,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AccessTokenGuard,
  CurrentPrincipal,
  RequireScopes,
  RequireStepUp,
  ScopeGuard,
} from '../auth/auth-guards.js';
import type { AuthenticatedPrincipal } from '../auth/access-token-verifier.js';
import { ApplicationsService } from './applications.service.js';

@Controller('applications')
@UseGuards(AccessTokenGuard, ScopeGuard)
@RequireScopes('auth:control:read')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  list(
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.applications.list(limit, cursor);
  }

  @Get(':applicationId')
  get(@Param('applicationId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.applications.get(id);
  }

  @Get(':applicationId/clients')
  listClients(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.applications.listClients(id, limit, cursor);
  }

  @Get('clients/:clientRegistrationId')
  getClient(@Param('clientRegistrationId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.applications.getClient(id);
  }

  @Get(':applicationId/access-grants')
  listAccessGrants(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.applications.listAccessGrants(id, limit, cursor);
  }

  @Put(':applicationId/access-grants/:identityId')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  grantAccess(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) applicationId: string,
    @Param('identityId', new ParseUUIDPipe({ version: '4' })) identityId: string,
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.grantAccess(applicationId, identityId, body, principal, idempotencyKey, correlationId);
  }

  @Post(':applicationId/access-grants/:identityId/revoke')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  revokeAccess(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) applicationId: string,
    @Param('identityId', new ParseUUIDPipe({ version: '4' })) identityId: string,
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.revokeAccess(applicationId, identityId, body, principal, idempotencyKey, correlationId);
  }

  @Post()
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  register(
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.register(body, principal, idempotencyKey, correlationId);
  }

  @Post(':applicationId/approve')
  @HttpCode(200)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  approve(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.transition(id, 'approve', body, principal, idempotencyKey, correlationId);
  }

  @Post(':applicationId/suspend')
  @HttpCode(200)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  suspend(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.transition(id, 'suspend', body, principal, idempotencyKey, correlationId);
  }

  @Post(':applicationId/activate')
  @HttpCode(200)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  activate(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.transition(id, 'activate', body, principal, idempotencyKey, correlationId);
  }

  @Post(':applicationId/clients')
  @HttpCode(201)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  registerClient(
    @Param('applicationId', new ParseUUIDPipe({ version: '4' })) applicationId: string,
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.registerClient(applicationId, body, principal, idempotencyKey, correlationId);
  }
}

@Controller('clients')
@UseGuards(AccessTokenGuard, ScopeGuard)
@RequireScopes('auth:control:read')
export class ClientsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get(':clientRegistrationId')
  get(@Param('clientRegistrationId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.applications.getClient(id);
  }

  @Patch(':clientRegistrationId')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  revise(
    @Param('clientRegistrationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: unknown,
    @Headers('if-match') ifMatch: string | undefined,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.reviseClient(id, body, ifMatch, principal, idempotencyKey, correlationId);
  }

  @Post(':clientRegistrationId/activate')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  activate(
    @Param('clientRegistrationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: unknown,
    @Headers('if-match') ifMatch: string | undefined,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.transitionClient(id, 'activate', body, ifMatch, principal, idempotencyKey, correlationId);
  }

  @Post(':clientRegistrationId/approve')
  @HttpCode(200)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  approve(
    @Param('clientRegistrationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: unknown,
    @Headers('if-match') ifMatch: string | undefined,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.transitionClient(id, 'approve', body, ifMatch, principal, idempotencyKey, correlationId);
  }

  @Post(':clientRegistrationId/suspend')
  @HttpCode(202)
  @RequireScopes('auth:control:critical')
  @RequireStepUp()
  suspend(
    @Param('clientRegistrationId', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: unknown,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId?: string,
  ) {
    return this.applications.transitionClient(id, 'suspend', body, undefined, principal, idempotencyKey, correlationId);
  }
}
