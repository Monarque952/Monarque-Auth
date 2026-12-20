import {
  Controller,
  Body,
  Headers,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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
}
