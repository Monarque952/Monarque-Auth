import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';

export async function createApp(): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ bodyLimit: 64 * 1024 }),
    { bufferLogs: true },
  );

  app.setGlobalPrefix('control/api/v1');
  app.enableShutdownHooks(['SIGINT', 'SIGTERM']);
  return app;
}
