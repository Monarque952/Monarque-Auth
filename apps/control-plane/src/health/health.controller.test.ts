import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../create-app.js';

let app: NestFastifyApplication;

before(async () => {
  delete process.env.DATABASE_URL;
  app = await createApp();
  await app.init();
});

after(async () => {
  await app.close();
});

test('liveness returns the contract response without dependency details', async () => {
  const response = await app.inject({ method: 'GET', url: '/control/api/v1/health/live' });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: 'ok' });
});

test('readiness fails closed when the database is not configured', async () => {
  const response = await app.inject({ method: 'GET', url: '/control/api/v1/health/ready' });

  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.json(), { status: 'not_ready' });
});

test('application reads require a bearer token before accessing the database', async () => {
  const response = await app.inject({ method: 'GET', url: '/control/api/v1/applications' });

  assert.equal(response.statusCode, 401);
});

test('identity reads require a bearer token before accessing the database', async () => {
  const response = await app.inject({ method: 'GET', url: '/control/api/v1/identities' });

  assert.equal(response.statusCode, 401);
});
