import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { DatabasePool } from '../database/database.module.js';
import { AuditService, OperationsService } from './operations.service.js';

const operationRow = {
  id: '58f7b6ea-52df-4fb2-84b8-2f0ca594a2d8',
  status: 'succeeded' as const,
  safe_error_code: null,
  created_at: new Date('2026-12-20T10:00:00.000Z'),
  updated_at: new Date('2026-12-20T10:00:00.000Z'),
  correlation_id: 'synthetic-correlation-id',
};

const auditRows = [
  {
    id: '58f7b6ea-52df-4fb2-84b8-2f0ca594a2d8',
    event_type: 'application.registration.requested',
    actor_identity_id: null,
    target_type: 'application',
    target_id: 'synthetic-app-id',
    correlation_id: 'synthetic-correlation-id',
    occurred_at: new Date('2026-12-20T10:00:00.000Z'),
    safe_metadata: { environment: 'development' },
  },
];

function poolWithQuery(query: (sql: string, values?: unknown[]) => Promise<{ rows: object[] }>) {
  return { query } as unknown as DatabasePool;
}

test('returns safe operation state and hides database failures', async () => {
  const operations = new OperationsService(poolWithQuery(async () => ({ rows: [operationRow] })));
  assert.deepEqual(await operations.get(operationRow.id), {
    operationId: operationRow.id,
    status: 'succeeded',
    safeErrorCode: null,
    createdAt: operationRow.created_at.toISOString(),
    updatedAt: operationRow.updated_at.toISOString(),
    correlationId: operationRow.correlation_id,
  });
  await assert.rejects(
    new OperationsService(poolWithQuery(async () => ({ rows: [] }))).get(operationRow.id),
    NotFoundException,
  );
  await assert.rejects(new OperationsService(null).get(operationRow.id), ServiceUnavailableException);
});

test('lists redacted audit fields with bounded cursor pagination and date filters', async () => {
  const valuesSeen: unknown[][] = [];
  const audit = new AuditService(poolWithQuery(async (_sql, values) => {
    valuesSeen.push(values ?? []);
    return { rows: [...auditRows, { ...auditRows[0]!, id: '4a5a8e74-9570-4faf-a61c-0a05d99de9bb' }] };
  }));
  const from = '2026-12-20T09:00:00Z';
  const to = '2026-12-20T11:00:00+00:00';
  const page = await audit.list(from, to, '1');
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0]?.eventType, 'application.registration.requested');
  assert.deepEqual(page.items[0]?.safeMetadata, { environment: 'development' });
  assert.equal(typeof page.nextCursor, 'string');
  assert.deepEqual(valuesSeen[0]?.slice(0, 2), [
    new Date(from).toISOString(),
    new Date(to).toISOString(),
  ]);
  await audit.list(from, to, '1', page.nextCursor ?? undefined);
  assert.equal(valuesSeen[1]?.length, 5);
});

test('rejects invalid audit ranges, cursors and limits before querying', async () => {
  let queried = false;
  const audit = new AuditService(poolWithQuery(async () => {
    queried = true;
    return { rows: [] };
  }));
  await assert.rejects(audit.list('not-a-date'), BadRequestException);
  await assert.rejects(audit.list('2026-02-30T00:00:00Z'), BadRequestException);
  await assert.rejects(audit.list('2026-12-21T00:00:00Z', '2026-12-20T00:00:00Z'), BadRequestException);
  await assert.rejects(audit.list(undefined, undefined, '101'), BadRequestException);
  await assert.rejects(audit.list(undefined, undefined, '25', 'invalid'), BadRequestException);
  assert.equal(queried, false);
  await assert.rejects(new AuditService(null).list(), ServiceUnavailableException);
});
