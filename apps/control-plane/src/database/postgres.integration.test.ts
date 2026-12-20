import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { ConflictException } from '@nestjs/common';
import { Pool } from 'pg';
import type { AuthenticatedPrincipal } from '../auth/access-token-verifier.js';
import { ApplicationsService } from '../applications/applications.service.js';
import { IdentitiesService } from '../identities/identities.service.js';
import { AuditService, OperationsService } from '../operations/operations.service.js';

const connectionString = process.env.DATABASE_URL;

test('PostgreSQL serves protected resource read queries against the migrated schema', {
  skip: !connectionString,
}, async () => {
  if (!connectionString) return;
  const pool = new Pool({ connectionString, max: 1 });
  const identityId = randomUUID();
  const applicationId = randomUUID();
  const now = new Date();

  try {
    await pool.query(
      `INSERT INTO monarque_identity (id, status, created_at, updated_at)
       VALUES ($1, 'active', $2, $2)`,
      [identityId, now],
    );
    await pool.query(
      `INSERT INTO application_registration
       (id, slug, display_name, environment, status, access_policy, created_by, created_at, updated_at)
       VALUES ($1, 'siper-ci', 'Synthetic SIPER', 'development', 'pending_review', 'invitation', $2, $3, $3)`,
      [applicationId, identityId, now],
    );

    const identities = new IdentitiesService(pool);
    const applications = new ApplicationsService(pool);
    assert.equal((await identities.get(identityId)).id, identityId);
    assert.equal((await identities.list('100')).items.some((item) => item.id === identityId), true);
    assert.equal((await applications.get(applicationId)).slug, 'siper-ci');
    assert.equal((await applications.list('100')).items.some((item) => item.id === applicationId), true);
  } finally {
    await pool.query('DELETE FROM application_registration WHERE id = $1', [applicationId]);
    await pool.query('DELETE FROM monarque_identity WHERE id = $1', [identityId]);
    await pool.end();
  }
});

test('application registration commits an audited idempotent operation and a minimal outbox event', {
  skip: !connectionString,
}, async () => {
  if (!connectionString) return;
  const pool = new Pool({ connectionString, max: 1 });
  const identityId = randomUUID();
  const subjectLinkId = randomUUID();
  const issuer = 'https://auth.example.test/realms/monarque-ci';
  const subject = `synthetic-${randomUUID()}`;
  const now = new Date();
  const principal: AuthenticatedPrincipal = {
    issuer,
    subject,
    scopes: ['auth:control:critical'],
  };
  const request = {
    slug: 'siper-registration-ci',
    displayName: 'Synthetic SIPER registration',
    environment: 'development',
    accessPolicy: 'invitation',
    reason: 'Synthetic CI contract verification',
  };
  const idempotencyKey = `ci-${randomUUID()}-${randomUUID()}`;
  const correlationId = randomUUID();
  const applications = new ApplicationsService(pool);

  try {
    await pool.query(
      `INSERT INTO monarque_identity (id, status, created_at, updated_at)
       VALUES ($1, 'active', $2, $2)`,
      [identityId, now],
    );
    await pool.query(
      `INSERT INTO external_subject
         (id, monarque_identity_id, issuer, subject, trust_level, status, linked_at, created_at)
       VALUES ($1, $2, $3, $4, 'local', 'active', $5, $5)`,
      [subjectLinkId, identityId, issuer, subject, now],
    );

    const created = await applications.register(request, principal, idempotencyKey, correlationId);
    assert.equal(created.status, 'pending_review');
    assert.equal(created.slug, request.slug);
    assert.deepEqual(
      await applications.register(request, principal, idempotencyKey, correlationId),
      created,
    );
    await assert.rejects(
      applications.register({ ...request, reason: 'Different synthetic audit reason' }, principal, idempotencyKey, correlationId),
      ConflictException,
    );

    const approveRequest = { reason: 'Synthetic approval for CI test' };
    const approveKey = `ci-approve-${randomUUID()}`;
    const approved = await applications.transition(
      created.id, 'approve', approveRequest, principal, approveKey, correlationId,
    );
    assert.equal(approved.status, 'approved');
    assert.deepEqual(
      await applications.transition(created.id, 'approve', approveRequest, principal, approveKey, correlationId),
      approved,
    );
    const suspendRequest = { reason: 'Synthetic suspension for CI test' };
    const suspended = await applications.transition(
      created.id, 'suspend', suspendRequest, principal, `ci-suspend-${randomUUID()}`, correlationId,
    );
    assert.equal(suspended.status, 'suspended');
    assert.deepEqual(
      await applications.register(request, principal, idempotencyKey, correlationId),
      created,
    );
    assert.deepEqual(
      await applications.transition(created.id, 'approve', approveRequest, principal, approveKey, correlationId),
      approved,
    );
    await assert.rejects(
      applications.transition(
        created.id, 'approve', approveRequest, principal, `ci-invalid-transition-${randomUUID()}`, correlationId,
      ),
      ConflictException,
    );

    const events = await pool.query<{ audit_count: number; outbox_count: number; operation_count: number }>(
      `SELECT
         (SELECT count(*)::int FROM audit_event WHERE target_id = $1) AS audit_count,
         (SELECT count(*)::int FROM outbox_event WHERE payload_minimal->>'applicationId' = $1) AS outbox_count,
         (SELECT count(*)::int FROM control_operation WHERE target_id = $1) AS operation_count`,
      [created.id],
    );
    assert.deepEqual(events.rows[0], { audit_count: 3, outbox_count: 3, operation_count: 3 });
    const operation = await pool.query<{ id: string }>(
      "SELECT id FROM control_operation WHERE target_type = 'application' AND target_id = $1",
      [created.id],
    );
    const operationState = await new OperationsService(pool).get(operation.rows[0]!.id);
    assert.equal(operationState.status, 'succeeded');
    const auditPage = await new AuditService(pool).list(
      new Date(now.getTime() - 60_000).toISOString(),
      new Date(now.getTime() + 60_000).toISOString(),
      '100',
    );
    assert.equal(auditPage.items.some((event) => event.targetId === created.id), true);
    const grantId = randomUUID();
    await pool.query(
      `INSERT INTO application_access_grant
         (id, application_id, monarque_identity_id, status, reason_code, granted_by)
       VALUES ($1, $2, $3, 'active', 'synthetic_ci_test', $3)`,
      [grantId, created.id, identityId],
    );
    const grants = await applications.listAccessGrants(created.id);
    assert.equal(grants.items.some((grant) => grant.id === grantId && grant.identityId === identityId), true);
  } finally {
    const operations = await pool.query<{ id: string }>(
      "SELECT id FROM control_operation WHERE target_type = 'application' AND target_id IN (SELECT id::text FROM application_registration WHERE slug = $1)",
      [request.slug],
    );
    const operationIds = operations.rows.map((row) => row.id);
    if (operationIds.length) {
      await pool.query('DELETE FROM outbox_event WHERE operation_id = ANY($1::uuid[])', [operationIds]);
      await pool.query('DELETE FROM idempotency_record WHERE operation_id = ANY($1::uuid[])', [operationIds]);
    }
    await pool.query("DELETE FROM audit_event WHERE target_type = 'application' AND target_id IN (SELECT id::text FROM application_registration WHERE slug = $1)", [request.slug]);
    await pool.query("DELETE FROM control_operation WHERE target_type = 'application' AND target_id IN (SELECT id::text FROM application_registration WHERE slug = $1)", [request.slug]);
    await pool.query('DELETE FROM application_access_grant WHERE application_id IN (SELECT id FROM application_registration WHERE slug = $1)', [request.slug]);
    await pool.query('DELETE FROM application_registration WHERE slug = $1', [request.slug]);
    await pool.query('DELETE FROM external_subject WHERE id = $1', [subjectLinkId]);
    await pool.query('DELETE FROM monarque_identity WHERE id = $1', [identityId]);
    await pool.end();
  }
});
