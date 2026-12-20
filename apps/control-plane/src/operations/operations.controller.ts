import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { AccessTokenGuard, RequireScopes, ScopeGuard } from '../auth/auth-guards.js';
import { AuditService, OperationsService } from './operations.service.js';

@Controller('operations')
@UseGuards(AccessTokenGuard, ScopeGuard)
@RequireScopes('auth:control:read')
export class OperationsController {
  constructor(private readonly operations: OperationsService) {}

  @Get(':operationId')
  get(@Param('operationId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.operations.get(id);
  }
}

@Controller('audit/events')
@UseGuards(AccessTokenGuard, ScopeGuard)
@RequireScopes('auth:control:read')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.audit.list(from, to, limit, cursor);
  }
}
