import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { DatabasePool } from '../database/database.module.js';
import { ApplicationsService } from './applications.service.js';

const rows = [
  {
    id: '8b8f8e74-9570-4faf-a61c-0a05d99de9bb',
    slug: 'siper',
    display_name: 'SIPER',
    environment: 'development' as const,
    status: 'pending_review' as const,
    access_policy: 'invitation' as const,
    created_at: new Date('2026-12-20T10:00:00.000Z'),
    version: 1,
  },
];
type TestRow = (typeof rows)[number];

function serviceWithQuery(query: (sql: string, values?: unknown[]) => Promise<{ rows: TestRow[] }>) {
  return new ApplicationsService({ query } as unknown as DatabasePool);
}

test('lists applications with a bounded page and stable opaque continuation cursor', async () => {
  const service = serviceWithQuery(async () => ({
    rows: [...rows, { ...rows[0]!, id: '4a5a8e74-9570-4faf-a61c-0a05d99de9bb' }],
  }));
  const page = await service.list('1');

  assert.equal(page.items.length, 1);
  assert.equal(page.items[0]?.displayName, 'SIPER');
  assert.equal(typeof page.nextCursor, 'string');
});

test('rejects invalid page limits and cursors before database access', async () => {
  const service = serviceWithQuery(async () => ({ rows }));
  await assert.rejects(service.list('101'), BadRequestException);
  await assert.rejects(service.list('25', 'invalid'), BadRequestException);
});

test('fails closed when the database is not configured', async () => {
  const service = new ApplicationsService(null);
  await assert.rejects(service.list(), ServiceUnavailableException);
  await assert.rejects(service.get(rows[0]!.id), ServiceUnavailableException);
  await assert.rejects(
    service.register({
      slug: 'siper',
      displayName: 'Synthetic SIPER',
      environment: 'development',
      accessPolicy: 'invitation',
      reason: 'Synthetic test registration',
    }, {
      issuer: 'https://auth.example.test/realms/monarque-dev',
      subject: 'synthetic-subject',
      scopes: ['auth:control:critical'],
    }, 'synthetic-idempotency-key-0001'),
    ServiceUnavailableException,
  );
});

test('rejects invalid application requests and missing idempotency before database access', async () => {
  const service = new ApplicationsService(null);
  const principal = {
    issuer: 'https://auth.example.test/realms/monarque-dev',
    subject: 'synthetic-subject',
    scopes: ['auth:control:critical'],
  };
  await assert.rejects(service.register({}, principal, 'synthetic-idempotency-key-0001'), UnprocessableEntityException);
  await assert.rejects(service.register({
    slug: 'siper',
    displayName: 'Synthetic SIPER',
    environment: 'development',
    accessPolicy: 'invitation',
    reason: 'Synthetic test registration',
  }, principal), BadRequestException);
});

test('returns not found without leaking database errors', async () => {
  const service = serviceWithQuery(async () => ({ rows: [] }));
  await assert.rejects(service.get(rows[0]!.id), NotFoundException);

  const failing = serviceWithQuery(async () => { throw new Error('database secret'); });
  await assert.rejects(failing.list(), ServiceUnavailableException);
});
