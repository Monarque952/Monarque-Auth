import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException, NotFoundException, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import type { DatabasePool } from '../database/database.module.js';
import { decodePageCursor, encodePageCursor, parsePageLimit } from '../database/page-cursor.js';
import { IdentitiesService } from './identities.service.js';

const rows = [{
  id: '8b8f8e74-9570-4faf-a61c-0a05d99de9bb',
  status: 'active' as const,
  created_at: new Date('2026-12-20T10:00:00.000Z'),
  updated_at: new Date('2026-12-20T10:00:00.000Z'),
  version: 1,
}];
type TestRow = (typeof rows)[number];

function serviceWithQuery(query: (sql: string, values?: unknown[]) => Promise<{ rows: TestRow[] }>) {
  return new IdentitiesService({ query } as unknown as DatabasePool);
}

test('shared page cursor rejects malformed values and enforces limits', () => {
  assert.equal(parsePageLimit(), 25);
  assert.throws(() => parsePageLimit('101'), BadRequestException);
  assert.throws(() => decodePageCursor('invalid'), BadRequestException);
  const value = encodePageCursor({ createdAt: rows[0]!.created_at.toISOString(), id: rows[0]!.id });
  assert.deepEqual(decodePageCursor(value), {
    createdAt: rows[0]!.created_at.toISOString(),
    id: rows[0]!.id,
  });
});

test('lists minimal identity state without personal or HR fields', async () => {
  const service = serviceWithQuery(async () => ({ rows }));
  const page = await service.list();
  assert.deepEqual(page.items[0], {
    id: rows[0]!.id,
    status: 'active',
    displayName: null,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    version: 1,
  });
  assert.equal(page.nextCursor, null);
});

test('fails closed for missing database and maps absent identities to 404', async () => {
  const missing = new IdentitiesService(null);
  await assert.rejects(missing.list(), ServiceUnavailableException);
  await assert.rejects(missing.get(rows[0]!.id), ServiceUnavailableException);

  const absent = serviceWithQuery(async () => ({ rows: [] }));
  await assert.rejects(absent.get(rows[0]!.id), NotFoundException);
});

test('validates identity provisioning and fails closed without a configured provider', async () => {
  const service = new IdentitiesService(null);
  const principal = {
    issuer: 'https://auth.example.test/realms/monarque-dev',
    subject: 'synthetic-subject',
    scopes: ['auth:control:critical'],
  };
  await assert.rejects(service.provision({}, principal, 'synthetic-idempotency-key-0001'), UnprocessableEntityException);
  await assert.rejects(service.provision({
    email: 'synthetic@example.test',
    username: 'synthetic-user',
    reason: 'Synthetic identity provisioning for contract coverage',
  }, principal, 'synthetic-idempotency-key-0001'), ServiceUnavailableException);
});
