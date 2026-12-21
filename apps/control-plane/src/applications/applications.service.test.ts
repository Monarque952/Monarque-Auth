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

test('validates and fails closed for the full client lifecycle operations', async () => {
  const service = new ApplicationsService(null);
  const principal = {
    issuer: 'https://auth.example.test/realms/monarque-dev',
    subject: 'synthetic-subject',
    scopes: ['auth:control:critical'],
  };
  const valid = {
    clientType: 'public_pkce',
    grantType: 'authorization_code',
    clientId: 'siper-web',
    audience: 'siper-api',
    redirectUris: ['https://siper.example.test/callback'],
    allowedScopes: ['openid', 'profile', 'email', 'siper:access'],
    reason: 'Synthetic client registration for contract coverage',
  } as const;
  await assert.rejects(service.registerClient(rows[0]!.id, {}, principal, 'synthetic-idempotency-key-0001'), UnprocessableEntityException);
  await assert.rejects(service.registerClient(rows[0]!.id, valid, principal, 'synthetic-idempotency-key-0001'), ServiceUnavailableException);
  await assert.rejects(service.reviseClient(rows[0]!.id, { audience: 'siper-api', reason: 'Synthetic client revision' }, 'W/"1"', principal, 'synthetic-idempotency-key-0002'), ServiceUnavailableException);
  await assert.rejects(service.transitionClient(rows[0]!.id, 'approve', { reason: 'Synthetic client approval' }, 'W/"1"', principal, 'synthetic-idempotency-key-0003'), ServiceUnavailableException);
  await assert.rejects(service.transitionClient(rows[0]!.id, 'activate', { reason: 'Synthetic client activation' }, undefined, principal, 'synthetic-idempotency-key-0004'), BadRequestException);
});

test('lists only coarse application grants with bounded pagination', async () => {
  const grantRows = [
    {
      id: '58f7b6ea-52df-4fb2-84b8-2f0ca594a2d8',
      application_id: rows[0]!.id,
      monarque_identity_id: '4a5a8e74-9570-4faf-a61c-0a05d99de9bb',
      status: 'active' as const,
      expires_at: null,
      created_at: new Date('2026-12-20T10:00:00.000Z'),
      revoked_at: null,
    },
  ];
  const service = new ApplicationsService({
    query: async (sql: string) => sql.includes('FROM application_registration')
      ? { rows: [{ id: rows[0]!.id }] }
      : { rows: [...grantRows, { ...grantRows[0]!, id: '6f21ae0b-3553-44a5-a6d5-f9793f0652c7' }] },
  } as unknown as DatabasePool);
  const page = await service.listAccessGrants(rows[0]!.id, '1');
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0]?.status, 'active');
  assert.equal(page.items[0]?.identityId, grantRows[0]!.monarque_identity_id);
  assert.equal(typeof page.nextCursor, 'string');

  const missing = new ApplicationsService({
    query: async () => ({ rows: [] }),
  } as unknown as DatabasePool);
  await assert.rejects(missing.listAccessGrants(rows[0]!.id), NotFoundException);
  await assert.rejects(new ApplicationsService(null).listAccessGrants(rows[0]!.id), ServiceUnavailableException);
});

test('returns not found without leaking database errors', async () => {
  const service = serviceWithQuery(async () => ({ rows: [] }));
  await assert.rejects(service.get(rows[0]!.id), NotFoundException);

  const failing = serviceWithQuery(async () => { throw new Error('database secret'); });
  await assert.rejects(failing.list(), ServiceUnavailableException);
});
