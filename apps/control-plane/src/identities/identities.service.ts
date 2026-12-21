import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, Optional, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';
import { decodePageCursor, encodePageCursor, parsePageLimit } from '../database/page-cursor.js';
import type { AuthenticatedPrincipal } from '../auth/access-token-verifier.js';
import { KeycloakAdminClient } from '../keycloak/keycloak-admin.client.js';

interface IdentityRow {
  id: string;
  status: 'provisioning' | 'email_pending' | 'active' | 'suspended' | 'deactivated';
  created_at: Date;
  updated_at: Date;
  version: number;
}

const IDENTITY_FIELDS = 'id, status, created_at, updated_at, version';
const ReasonRequestSchema = z.object({ reason: z.string().trim().min(8).max(500) }).strict();
const IdentityProvisionSchema = z.object({
  email: z.string().trim().email().max(254),
  username: z.string().trim().min(3).max(128).nullable().optional(),
  displayName: z.string().trim().max(160).nullable().optional(),
  reason: z.string().trim().min(8).max(500),
}).strict();

function digest(value: string): string { return createHash('sha256').update(value).digest('hex'); }
function acceptedOperation(operationId: string, correlationId: string, createdAt = new Date()) {
  return { operationId, status: 'accepted' as const, acceptedAt: createdAt.toISOString(), correlationId };
}
async function loadAcceptedOperation(client: PoolClient, operationId: string) {
  const result = await client.query<{ id: string; created_at: Date; correlation_id: string }>(
    'SELECT id, created_at, correlation_id FROM control_operation WHERE id = $1::uuid', [operationId],
  );
  const row = result.rows[0];
  if (!row) throw new ServiceUnavailableException();
  return acceptedOperation(row.id, row.correlation_id, row.created_at);
}

function present(row: IdentityRow) {
  return {
    id: row.id,
    status: row.status,
    displayName: null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    version: row.version,
  };
}

@Injectable()
export class IdentitiesService {
  constructor(
    @Inject(DATABASE_POOL) private readonly pool: DatabasePool,
    @Optional() private readonly keycloak: KeycloakAdminClient | null = null,
  ) {}

  async provision(
    body: unknown,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = IdentityProvisionSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid identity provisioning request');
    if (typeof idempotencyKeyValue !== 'string' || !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)) {
      throw new BadRequestException('A valid Idempotency-Key header is required');
    }
    if (correlationIdValue !== undefined && (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))) {
      throw new BadRequestException('Invalid X-Correlation-ID header');
    }
    if (!this.pool || !this.keycloak || !this.keycloak.configuredIssuer?.startsWith('https://')) {
      throw new ServiceUnavailableException('Identity provider is not configured for provisioning');
    }

    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify(parsed.data));
    const correlationId = correlationIdValue ?? randomUUID();
    let client: PoolClient;
    try { client = await this.pool.connect(); } catch { throw new ServiceUnavailableException(); }

    let userId: string | null = null;
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM idempotency_record WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 AND expires_at <= now()`, [actorKeyHash, idempotencyKeyHash]);
      const claimed = await client.query(
        `INSERT INTO idempotency_record (id, actor_key_hash, idempotency_key_hash, request_hash, expires_at)
         VALUES ($1::uuid, $2, $3, $4, now() + interval '24 hours')
         ON CONFLICT (actor_key_hash, idempotency_key_hash) DO NOTHING RETURNING id`,
        [randomUUID(), actorKeyHash, idempotencyKeyHash, requestHash],
      );
      if (claimed.rowCount !== 1) {
        const existing = await client.query<{ request_hash: string; response_status: number | null; operation_id: string | null }>(
          `SELECT request_hash, response_status, operation_id FROM idempotency_record
           WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 FOR UPDATE`, [actorKeyHash, idempotencyKeyHash],
        );
        const record = existing.rows[0];
        if (!record || record.request_hash !== requestHash) throw new ConflictException('Idempotency key was already used with a different request');
        if (record.response_status !== 202 || !record.operation_id) throw new ServiceUnavailableException();
        const replay = await loadAcceptedOperation(client, record.operation_id);
        await client.query('COMMIT');
        return replay;
      }
      const actorIdentity = await client.query<{ id: string }>(
        `SELECT identity.id FROM external_subject AS subject_link
         JOIN monarque_identity AS identity ON identity.id = subject_link.monarque_identity_id
         WHERE subject_link.issuer = $1 AND subject_link.subject = $2
           AND subject_link.status = 'active' AND identity.status = 'active'
         FOR SHARE OF identity`, [actor.issuer, actor.subject],
      );
      const actorIdentityId = actorIdentity.rows[0]?.id;
      if (!actorIdentityId) throw new ConflictException('Active control-plane identity is required');

      const created = await this.keycloak.createUser({
        email: parsed.data.email,
        ...(parsed.data.username !== undefined ? { username: parsed.data.username } : {}),
      });
      userId = created.id;
      await this.keycloak.sendVerificationEmail(userId);
      const identityId = randomUUID();
      await client.query(
        `INSERT INTO monarque_identity (id, status, iam_user_ref) VALUES ($1::uuid, 'email_pending', $2)`,
        [identityId, userId],
      );
      await client.query(
        `INSERT INTO external_subject (id, monarque_identity_id, issuer, subject, trust_level, status)
         VALUES ($1::uuid, $2::uuid, $3, $4, 'local', 'pending')`,
        [randomUUID(), identityId, this.keycloak.configuredIssuer, userId],
      );
      const operationId = randomUUID();
      await client.query(
        `INSERT INTO control_operation (id, operation_type, target_type, target_id, status, correlation_id, created_by, completed_at)
         VALUES ($1::uuid, 'identity.provision', 'identity', $2, 'succeeded', $3, $4::uuid, now())`,
        [operationId, identityId, correlationId, actorIdentityId],
      );
      await client.query(
        `INSERT INTO audit_event (id, event_type, actor_identity_id, target_type, target_id, outcome, reason_code, correlation_id, safe_metadata)
         VALUES ($1::uuid, 'identity.provision.requested', $2::uuid, 'identity', $3, 'succeeded', 'identity_provision_requested', $4, $5::jsonb)`,
        [randomUUID(), actorIdentityId, identityId, correlationId, JSON.stringify({ displayName: parsed.data.displayName ?? null })],
      );
      await client.query(
        `INSERT INTO outbox_event (id, operation_id, event_type, schema_version, payload_minimal, state)
         VALUES ($1::uuid, $2::uuid, 'identity.provision.requested', 1, $3::jsonb, 'pending')`,
        [randomUUID(), operationId, JSON.stringify({ identityId, iamUserRef: userId })],
      );
      await client.query(
        `UPDATE idempotency_record SET response_status = 202, operation_id = $3::uuid
         WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`, [actorKeyHash, idempotencyKeyHash, operationId],
      );
      await client.query('COMMIT');
      return acceptedOperation(operationId, correlationId);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (userId) await this.keycloak.deleteUser(userId).catch(() => undefined);
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException || error instanceof UnprocessableEntityException || error instanceof ServiceUnavailableException) throw error;
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') throw new ConflictException('The identity already exists');
      throw new ServiceUnavailableException();
    } finally { client.release(); }
  }

  async list(limitValue?: string, cursorValue?: string) {
    const limit = parsePageLimit(limitValue);
    const cursor = decodePageCursor(cursorValue);
    if (!this.pool) throw new ServiceUnavailableException();

    try {
      const result = cursor
        ? await this.pool.query<IdentityRow>(
            `SELECT ${IDENTITY_FIELDS} FROM monarque_identity
             WHERE (created_at, id) < ($1::timestamptz, $2::uuid)
             ORDER BY created_at DESC, id DESC LIMIT $3`,
            [cursor.createdAt, cursor.id, limit + 1],
          )
        : await this.pool.query<IdentityRow>(
            `SELECT ${IDENTITY_FIELDS} FROM monarque_identity
             ORDER BY created_at DESC, id DESC LIMIT $1`,
            [limit + 1],
          );
      const hasMore = result.rows.length > limit;
      const rows = result.rows.slice(0, limit);
      const last = rows.at(-1);
      return {
        items: rows.map(present),
        nextCursor: hasMore && last
          ? encodePageCursor({ createdAt: last.created_at.toISOString(), id: last.id })
          : null,
      };
    } catch {
      throw new ServiceUnavailableException();
    }
  }

  async get(id: string) {
    if (!this.pool) throw new ServiceUnavailableException();
    try {
      const result = await this.pool.query<IdentityRow>(
        `SELECT ${IDENTITY_FIELDS} FROM monarque_identity WHERE id = $1::uuid`,
        [id],
      );
      if (!result.rows[0]) throw new NotFoundException();
      return present(result.rows[0]);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException();
    }
  }

  async transition(identityId: string, action: 'suspend' | 'restore' | 'revoke_sessions', body: unknown, actor: AuthenticatedPrincipal, idempotencyKeyValue?: string, correlationIdValue?: string) {
    const parsed = ReasonRequestSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid identity transition');
    if (typeof idempotencyKeyValue !== 'string' || !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)) throw new BadRequestException('A valid Idempotency-Key header is required');
    if (correlationIdValue !== undefined && (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))) throw new BadRequestException('Invalid X-Correlation-ID header');
    if (!this.pool) throw new ServiceUnavailableException();
    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify({ action, identityId, reason: parsed.data.reason }));
    const correlationId = correlationIdValue ?? randomUUID();
    let client: PoolClient;
    try { client = await this.pool.connect(); } catch { throw new ServiceUnavailableException(); }
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM idempotency_record WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 AND expires_at <= now()`, [actorKeyHash, idempotencyKeyHash]);
      const claimed = await client.query(`INSERT INTO idempotency_record (id, actor_key_hash, idempotency_key_hash, request_hash, expires_at) VALUES ($1::uuid, $2, $3, $4, now() + interval '24 hours') ON CONFLICT (actor_key_hash, idempotency_key_hash) DO NOTHING RETURNING id`, [randomUUID(), actorKeyHash, idempotencyKeyHash, requestHash]);
      if (claimed.rowCount !== 1) {
        const existing = await client.query<{ request_hash: string; response_status: number | null; operation_id: string | null }>(`SELECT request_hash, response_status, operation_id FROM idempotency_record WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 FOR UPDATE`, [actorKeyHash, idempotencyKeyHash]);
        const record = existing.rows[0];
        if (!record || record.request_hash !== requestHash) throw new ConflictException('Idempotency key was already used with a different request');
        if (record.response_status !== 202 || !record.operation_id) throw new ServiceUnavailableException();
        const replay = await loadAcceptedOperation(client, record.operation_id);
        await client.query('COMMIT');
        return replay;
      }
      const actorIdentity = await client.query<{ id: string }>(`SELECT identity.id FROM external_subject AS subject_link JOIN monarque_identity AS identity ON identity.id = subject_link.monarque_identity_id WHERE subject_link.issuer = $1 AND subject_link.subject = $2 AND subject_link.status = 'active' AND identity.status = 'active' FOR SHARE OF identity`, [actor.issuer, actor.subject]);
      const actorIdentityId = actorIdentity.rows[0]?.id;
      if (!actorIdentityId) throw new ConflictException('Active control-plane identity is required');
      const current = await client.query<IdentityRow>(`SELECT ${IDENTITY_FIELDS} FROM monarque_identity WHERE id = $1::uuid FOR UPDATE`, [identityId]);
      const identity = current.rows[0];
      if (!identity) throw new NotFoundException();
      if (action === 'suspend' && identity.status !== 'active') throw new ConflictException('Only an active identity can be suspended');
      if (action === 'restore' && identity.status !== 'suspended') throw new ConflictException('Only a suspended identity can be restored');
      if (action !== 'revoke_sessions') await client.query(`UPDATE monarque_identity SET status = $2, version = version + 1, updated_at = now() WHERE id = $1::uuid`, [identityId, action === 'suspend' ? 'suspended' : 'active']);
      const operationId = randomUUID();
      const eventType = action === 'suspend' ? 'identity.suspended' : action === 'restore' ? 'identity.restored' : 'identity.sessions_revoked';
      await client.query(`INSERT INTO control_operation (id, operation_type, target_type, target_id, status, correlation_id, created_by, completed_at) VALUES ($1::uuid, $2, 'identity', $3, 'succeeded', $4, $5::uuid, now())`, [operationId, eventType, identityId, correlationId, actorIdentityId]);
      await client.query(`INSERT INTO audit_event (id, event_type, actor_identity_id, target_type, target_id, outcome, reason_code, correlation_id, safe_metadata) VALUES ($1::uuid, $2, $3::uuid, 'identity', $4, 'succeeded', $5, $6, '{}'::jsonb)`, [randomUUID(), eventType, actorIdentityId, identityId, eventType.replace('.', '_'), correlationId]);
      await client.query(`INSERT INTO outbox_event (id, operation_id, event_type, schema_version, payload_minimal, state) VALUES ($1::uuid, $2::uuid, $3, 1, $4::jsonb, 'pending')`, [randomUUID(), operationId, eventType, JSON.stringify({ identityId, action })]);
      await client.query(`UPDATE idempotency_record SET response_status = 202, operation_id = $3::uuid WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`, [actorKeyHash, idempotencyKeyHash, operationId]);
      await client.query('COMMIT');
      return acceptedOperation(operationId, correlationId);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException || error instanceof UnprocessableEntityException || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException();
    } finally { client.release(); }
  }
}
