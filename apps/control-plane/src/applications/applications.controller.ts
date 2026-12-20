import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard, RequireScopes, ScopeGuard } from '../auth/auth-guards.js';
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
}
