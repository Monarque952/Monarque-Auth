import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { AccessTokenGuard, RequireScopes, ScopeGuard } from '../auth/auth-guards.js';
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

  @Get(':identityId')
  get(@Param('identityId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.identities.get(id);
  }
}
