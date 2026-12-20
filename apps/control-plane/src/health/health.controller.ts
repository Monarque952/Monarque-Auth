import { Controller, Get, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { HealthService } from './health.service.js';

interface HealthResponse {
  status: 'ok' | 'not_ready';
}

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  liveness(): HealthResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  async readiness(@Res({ passthrough: true }) reply: FastifyReply): Promise<HealthResponse> {
    const isReady = await this.healthService.isReady();
    reply.status(isReady ? 200 : 503);
    return { status: isReady ? 'ok' : 'not_ready' };
  }
}
