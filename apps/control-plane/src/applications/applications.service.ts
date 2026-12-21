import {
  ConflictException,
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';
import { decodePageCursor, encodePageCursor, parsePageLimit } from '../database/page-cursor.js';
import type { AuthenticatedPrincipal } from '../auth/access-token-verifier.js';

interface ApplicationRow {
  id: string;
  slug: string;
  display_name: string;
  environment: 'development' | 'staging' | 'production';
  status: 'pending_review' | 'approved' | 'active' | 'suspended' | 'retired';
  access_policy: 'invitation' | 'approval';
  created_at: Date;
  version: number;
}

interface HistoricalApplicationRow extends ApplicationRow {
  operation_type: string;
  operation_version: number;
}

interface AccessGrantRow {
  id: string;
  application_id: string;
  monarque_identity_id: string;
  status: 'active' | 'revoked' | 'expired';
  expires_at: Date | null;
  created_at: Date;
  revoked_at: Date | null;
}

interface OAuthClientRow {
  id: string;
  application_id: string;
  client_id: string;
  client_type: 'confidential_bff' | 'public_pkce' | 'confidential_service';
  grant_type: 'authorization_code' | 'client_credentials';
  audience: string;
  redirect_uris: unknown;
  allowed_scopes: unknown;
  status: 'draft' | 'pending_review' | 'approved' | 'provisioning' | 'active' | 'suspended' | 'retired';
  revision: number;
  created_at: Date;
}

const APPLICATION_FIELDS = `id, slug, display_name, environment, status,
  access_policy, created_at, version`;

const ApplicationCreateSchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9-]{1,62}$/),
  displayName: z.string().trim().min(2).max(120),
  environment: z.enum(['development', 'staging', 'production']),
  accessPolicy: z.enum(['invitation', 'approval']),
  reason: z.string().trim().min(8).max(500),
}).strict();

type ApplicationCreateRequest = z.infer<typeof ApplicationCreateSchema>;
const ReasonRequestSchema = z.object({ reason: z.string().trim().min(8).max(500) }).strict();
const GrantRequestSchema = z.object({
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  reason: z.string().trim().min(8).max(500),
}).strict();
const ClientCreateSchema = z.object({
  clientType: z.enum(['confidential_bff', 'public_pkce', 'confidential_service']),
  grantType: z.enum(['authorization_code', 'client_credentials']),
  clientId: z.string().regex(/^[a-zA-Z0-9._:-]{3,128}$/),
  audience: z.string().regex(/^[a-zA-Z0-9._:-]{3,128}$/),
  redirectUris: z.array(z.string().url()).max(20),
  sectorIdentifierUri: z.string().url().nullable().optional(),
  allowedScopes: z.array(z.string().regex(/^[a-z][a-z0-9:._-]{1,127}$/)).min(1).max(20),
  reason: z.string().trim().min(8).max(500),
}).strict().superRefine((value, ctx) => {
  if (value.allowedScopes.some((scope) => scope.startsWith('hr:'))) {
    ctx.addIssue({ code: 'custom', path: ['allowedScopes'], message: 'HR scopes are owned by SIPER and cannot be issued by Auth' });
  }
  if (value.grantType === 'client_credentials') {
    if (value.clientType !== 'confidential_service') ctx.addIssue({ code: 'custom', path: ['clientType'], message: 'Service clients require confidential_service' });
    if (value.redirectUris.length !== 0) ctx.addIssue({ code: 'custom', path: ['redirectUris'], message: 'Service clients cannot have redirect URIs' });
    if (value.sectorIdentifierUri !== undefined && value.sectorIdentifierUri !== null) ctx.addIssue({ code: 'custom', path: ['sectorIdentifierUri'], message: 'Service clients cannot have a sector identifier' });
    if (value.allowedScopes.some((scope) => scope !== 'siper:service')) ctx.addIssue({ code: 'custom', path: ['allowedScopes'], message: 'Service clients may only request siper:service' });
  } else {
    if (value.clientType === 'confidential_service') ctx.addIssue({ code: 'custom', path: ['clientType'], message: 'Authorization-code clients cannot be confidential_service' });
    if (value.redirectUris.length === 0) ctx.addIssue({ code: 'custom', path: ['redirectUris'], message: 'Authorization-code clients require a redirect URI' });
    if (value.allowedScopes.some((scope) => !['openid', 'profile', 'email', 'siper:access'].includes(scope))) ctx.addIssue({ code: 'custom', path: ['allowedScopes'], message: 'Unsupported human client scope' });
  }
});
const ClientPatchSchema = z.object({
  audience: z.string().regex(/^[a-zA-Z0-9._:-]{3,128}$/).optional(),
  redirectUris: z.array(z.string().url()).min(1).max(20).optional(),
  allowedScopes: z.array(z.string()).min(1).max(20).optional(),
  sectorIdentifierUri: z.string().url().nullable().optional(),
  reason: z.string().trim().min(8).max(500),
}).strict().refine((value) => Object.keys(value).some((key) => key !== 'reason'), { message: 'At least one client field must change' });

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function present(row: ApplicationRow) {
  return {
    id: row.id,
    slug: row.slug,
    displayName: row.display_name,
    environment: row.environment,
    status: row.status,
    accessPolicy: row.access_policy,
    createdAt: row.created_at.toISOString(),
    version: row.version,
  };
}

function presentHistorical(row: HistoricalApplicationRow) {
  const statusByOperation: Record<string, ApplicationRow['status']> = {
    'application.register': 'pending_review',
    'application.approve': 'approved',
    'application.activate': 'active',
    'application.suspend': 'suspended',
  };
  const status = statusByOperation[row.operation_type];
  if (!status || !Number.isInteger(row.operation_version) || row.operation_version < 1) {
    throw new ServiceUnavailableException();
  }
  return { ...present(row), status, version: row.operation_version };
}

function presentGrant(row: AccessGrantRow) {
  return {
    id: row.id,
    applicationId: row.application_id,
    identityId: row.monarque_identity_id,
    status: row.status,
    expiresAt: row.expires_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
    revokedAt: row.revoked_at?.toISOString() ?? null,
  };
}

function presentClient(row: OAuthClientRow) {
  return {
    id: row.id,
    applicationId: row.application_id,
    clientId: row.client_id,
    clientType: row.client_type,
    grantType: row.grant_type,
    audience: row.audience,
    redirectUris: Array.isArray(row.redirect_uris) ? row.redirect_uris : [],
    allowedScopes: Array.isArray(row.allowed_scopes) ? row.allowed_scopes : [],
    status: row.status,
    revision: row.revision,
    etag: `W/\"${row.revision}\"`,
  };
}

function acceptedOperation(operationId: string, correlationId: string, createdAt = new Date()) {
  return {
    operationId,
    status: 'accepted' as const,
    acceptedAt: createdAt.toISOString(),
    correlationId,
  };
}

async function loadAcceptedOperation(client: PoolClient, operationId: string) {
  const result = await client.query<{ id: string; created_at: Date; correlation_id: string }>(
    `SELECT id, created_at, correlation_id FROM control_operation WHERE id = $1::uuid`,
    [operationId],
  );
  const row = result.rows[0];
  if (!row) throw new ServiceUnavailableException();
  return acceptedOperation(row.id, row.correlation_id, row.created_at);
}

async function loadHistoricalApplication(client: PoolClient, operationId: string) {
  const result = await client.query<HistoricalApplicationRow>(
    `SELECT application.id, application.slug, application.display_name,
            application.environment, application.status, application.access_policy,
            application.created_at, application.version, operation.operation_type,
            (SELECT count(*)::int
             FROM control_operation AS ordered_operation
             WHERE ordered_operation.target_type = 'application'
               AND ordered_operation.target_id = application.id::text
               AND (ordered_operation.created_at < operation.created_at OR
                    (ordered_operation.created_at = operation.created_at AND ordered_operation.id <= operation.id)))
              AS operation_version
     FROM control_operation AS operation
     JOIN application_registration AS application
       ON application.id::text = operation.target_id
     WHERE operation.id = $1::uuid AND operation.target_type = 'application'`,
    [operationId],
  );
  return result.rows[0] ? presentHistorical(result.rows[0]) : null;
}

async function loadClientByOperation(client: PoolClient, operationId: string) {
  const result = await client.query<OAuthClientRow>(
    `SELECT c.id, c.application_id, c.client_id, c.client_type, c.grant_type,
            c.audience, c.redirect_uris, c.allowed_scopes, c.status, c.revision, c.created_at
     FROM oauth_client_registration AS c
     JOIN control_operation AS operation ON operation.target_id = c.id::text
     WHERE operation.id = $1::uuid AND operation.target_type = 'oauth_client_registration'`,
    [operationId],
  );
  return result.rows[0] ? presentClient(result.rows[0]) : null;
}

@Injectable()
export class ApplicationsService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: DatabasePool) {}

  async listAccessGrants(applicationId: string, limitValue?: string, cursorValue?: string) {
    const limit = parsePageLimit(limitValue);
    const cursor = decodePageCursor(cursorValue);
    if (!this.pool) throw new ServiceUnavailableException();
    try {
      const application = await this.pool.query<{ id: string }>(
        'SELECT id FROM application_registration WHERE id = $1::uuid',
        [applicationId],
      );
      if (!application.rows[0]) throw new NotFoundException();
      const result = cursor
        ? await this.pool.query<AccessGrantRow>(
            `SELECT id, application_id, monarque_identity_id, status, expires_at, created_at, revoked_at
             FROM application_access_grant
             WHERE application_id = $1::uuid
               AND (created_at, id) < ($2::timestamptz, $3::uuid)
             ORDER BY created_at DESC, id DESC LIMIT $4`,
            [applicationId, cursor.createdAt, cursor.id, limit + 1],
          )
        : await this.pool.query<AccessGrantRow>(
            `SELECT id, application_id, monarque_identity_id, status, expires_at, created_at, revoked_at
             FROM application_access_grant
             WHERE application_id = $1::uuid
             ORDER BY created_at DESC, id DESC LIMIT $2`,
            [applicationId, limit + 1],
          );
      const hasMore = result.rows.length > limit;
      const rows = result.rows.slice(0, limit);
      const last = rows.at(-1);
      return {
        items: rows.map(presentGrant),
        nextCursor: hasMore && last
          ? encodePageCursor({ createdAt: last.created_at.toISOString(), id: last.id })
          : null,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException();
    }
  }

  async listClients(applicationId: string, limitValue?: string, cursorValue?: string) {
    const limit = parsePageLimit(limitValue);
    const cursor = decodePageCursor(cursorValue);
    if (!this.pool) throw new ServiceUnavailableException();
    try {
      const application = await this.pool.query<{ id: string }>('SELECT id FROM application_registration WHERE id = $1::uuid', [applicationId]);
      if (!application.rows[0]) throw new NotFoundException();
      const result = cursor
        ? await this.pool.query<OAuthClientRow>(
            `SELECT id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at
             FROM oauth_client_registration WHERE application_id = $1::uuid
               AND (created_at, id) < ($2::timestamptz, $3::uuid)
             ORDER BY created_at DESC, id DESC LIMIT $4`, [applicationId, cursor.createdAt, cursor.id, limit + 1],
          )
        : await this.pool.query<OAuthClientRow>(
            `SELECT id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at
             FROM oauth_client_registration WHERE application_id = $1::uuid
             ORDER BY created_at DESC, id DESC LIMIT $2`, [applicationId, limit + 1],
          );
      const hasMore = result.rows.length > limit;
      const rows = result.rows.slice(0, limit);
      const last = rows.at(-1);
      return { items: rows.map(presentClient), nextCursor: hasMore && last ? encodePageCursor({ createdAt: last.created_at.toISOString(), id: last.id }) : null };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException();
    }
  }

  async getClient(id: string) {
    if (!this.pool) throw new ServiceUnavailableException();
    try {
      const result = await this.pool.query<OAuthClientRow>(
        `SELECT id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at
         FROM oauth_client_registration WHERE id = $1::uuid`, [id],
      );
      if (!result.rows[0]) throw new NotFoundException();
      return presentClient(result.rows[0]);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException();
    }
  }

  async registerClient(
    applicationId: string,
    body: unknown,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = ClientCreateSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid client registration');
    if (typeof idempotencyKeyValue !== 'string' || !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)) throw new BadRequestException('A valid Idempotency-Key header is required');
    if (correlationIdValue !== undefined && (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))) throw new BadRequestException('Invalid X-Correlation-ID header');
    if (!this.pool) throw new ServiceUnavailableException();
    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify({ applicationId, ...parsed.data }));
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
        if (record.response_status !== 201 || !record.operation_id) throw new ServiceUnavailableException();
        const replay = await loadClientByOperation(client, record.operation_id);
        if (!replay) throw new ServiceUnavailableException();
        await client.query('COMMIT');
        return replay;
      }
      const actorIdentity = await client.query<{ id: string }>(`SELECT identity.id FROM external_subject AS subject_link JOIN monarque_identity AS identity ON identity.id = subject_link.monarque_identity_id WHERE subject_link.issuer = $1 AND subject_link.subject = $2 AND subject_link.status = 'active' AND identity.status = 'active' FOR SHARE OF identity`, [actor.issuer, actor.subject]);
      const actorIdentityId = actorIdentity.rows[0]?.id;
      if (!actorIdentityId) throw new ConflictException('Active control-plane identity is required');
      const application = await client.query<{ status: ApplicationRow['status'] }>(`SELECT status FROM application_registration WHERE id = $1::uuid FOR SHARE`, [applicationId]);
      if (!application.rows[0]) throw new NotFoundException();
      if (application.rows[0].status !== 'approved' && application.rows[0].status !== 'active') throw new ConflictException('Application state does not allow client registration');
      const clientId = randomUUID();
      const credentialRef = parsed.data.clientType === 'public_pkce' ? null : `env://oauth-client/${parsed.data.clientId}`;
      const created = await client.query<OAuthClientRow>(
        `INSERT INTO oauth_client_registration
           (id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, sector_identifier_uri, status, credential_secret_ref, created_by)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, 'pending_review', $10, $11::uuid)
         RETURNING id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at`,
        [clientId, applicationId, parsed.data.clientId, parsed.data.clientType, parsed.data.grantType, parsed.data.audience, JSON.stringify(parsed.data.redirectUris), JSON.stringify(parsed.data.allowedScopes), parsed.data.sectorIdentifierUri ?? null, credentialRef, actorIdentityId],
      );
      const operationId = randomUUID();
      await client.query(`INSERT INTO control_operation (id, operation_type, target_type, target_id, status, correlation_id, created_by, completed_at) VALUES ($1::uuid, 'client.register', 'oauth_client_registration', $2, 'succeeded', $3, $4::uuid, now())`, [operationId, clientId, correlationId, actorIdentityId]);
      await client.query(`INSERT INTO audit_event (id, event_type, actor_identity_id, target_type, target_id, outcome, reason_code, correlation_id, safe_metadata) VALUES ($1::uuid, 'client.registration.requested', $2::uuid, 'oauth_client_registration', $3, 'succeeded', 'client_registration_requested', $4, $5::jsonb)`, [randomUUID(), actorIdentityId, clientId, correlationId, JSON.stringify({ applicationId })]);
      await client.query(`INSERT INTO outbox_event (id, operation_id, event_type, schema_version, payload_minimal, state) VALUES ($1::uuid, $2::uuid, 'client.registration.requested', 1, $3::jsonb, 'pending')`, [randomUUID(), operationId, JSON.stringify({ applicationId, clientRegistrationId: clientId })]);
      await client.query(`UPDATE idempotency_record SET response_status = 201, operation_id = $3::uuid WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`, [actorKeyHash, idempotencyKeyHash, operationId]);
      await client.query('COMMIT');
      return presentClient(created.rows[0]!);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException || error instanceof UnprocessableEntityException || error instanceof ServiceUnavailableException) throw error;
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') throw new ConflictException('The client id is already registered');
      throw new ServiceUnavailableException();
    } finally { client.release(); }
  }

  async reviseClient(
    clientRegistrationId: string,
    body: unknown,
    ifMatch: string | undefined,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = ClientPatchSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid client revision');
    const expectedRevision = this.parseIfMatch(ifMatch);
    if (typeof idempotencyKeyValue !== 'string' || !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)) throw new BadRequestException('A valid Idempotency-Key header is required');
    if (correlationIdValue !== undefined && (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))) throw new BadRequestException('Invalid X-Correlation-ID header');
    if (!this.pool) throw new ServiceUnavailableException();
    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify({ clientRegistrationId, ifMatch, ...parsed.data }));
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
      const currentResult = await client.query<OAuthClientRow>(`SELECT id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at FROM oauth_client_registration WHERE id = $1::uuid FOR UPDATE`, [clientRegistrationId]);
      const current = currentResult.rows[0];
      if (!current) throw new NotFoundException();
      if (current.revision !== expectedRevision) throw new ConflictException('If-Match does not match the current client revision');
      if (current.status === 'retired') throw new ConflictException('Retired clients cannot be revised');
      const merged = {
        clientType: current.client_type,
        grantType: current.grant_type,
        clientId: current.client_id,
        audience: parsed.data.audience ?? current.audience,
        redirectUris: parsed.data.redirectUris ?? (Array.isArray(current.redirect_uris) ? current.redirect_uris as string[] : []),
        sectorIdentifierUri: parsed.data.sectorIdentifierUri === undefined ? null : parsed.data.sectorIdentifierUri,
        allowedScopes: parsed.data.allowedScopes ?? (Array.isArray(current.allowed_scopes) ? current.allowed_scopes as string[] : []),
        reason: parsed.data.reason,
      };
      const validMerged = ClientCreateSchema.safeParse(merged);
      if (!validMerged.success) throw new UnprocessableEntityException('Client revision violates the OAuth client contract');
      const changed = await client.query<OAuthClientRow>(`UPDATE oauth_client_registration SET audience = $2, redirect_uris = $3::jsonb, allowed_scopes = $4::jsonb, sector_identifier_uri = $5, status = 'pending_review', revision = revision + 1, updated_at = now() WHERE id = $1::uuid RETURNING id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at`, [clientRegistrationId, validMerged.data.audience, JSON.stringify(validMerged.data.redirectUris), JSON.stringify(validMerged.data.allowedScopes), validMerged.data.sectorIdentifierUri ?? null]);
      const operationId = randomUUID();
      await client.query(`INSERT INTO control_operation (id, operation_type, target_type, target_id, status, correlation_id, created_by, completed_at) VALUES ($1::uuid, 'client.revise', 'oauth_client_registration', $2, 'succeeded', $3, $4::uuid, now())`, [operationId, clientRegistrationId, correlationId, actorIdentityId]);
      await client.query(`INSERT INTO audit_event (id, event_type, actor_identity_id, target_type, target_id, outcome, reason_code, correlation_id, safe_metadata) VALUES ($1::uuid, 'client.revised', $2::uuid, 'oauth_client_registration', $3, 'succeeded', 'client_revised', $4, '{}'::jsonb)`, [randomUUID(), actorIdentityId, clientRegistrationId, correlationId]);
      await client.query(`INSERT INTO outbox_event (id, operation_id, event_type, schema_version, payload_minimal, state) VALUES ($1::uuid, $2::uuid, 'client.revised', 1, $3::jsonb, 'pending')`, [randomUUID(), operationId, JSON.stringify({ clientRegistrationId, status: 'pending_review' })]);
      await client.query(`UPDATE idempotency_record SET response_status = 202, operation_id = $3::uuid WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`, [actorKeyHash, idempotencyKeyHash, operationId]);
      await client.query('COMMIT');
      return acceptedOperation(operationId, correlationId);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException || error instanceof UnprocessableEntityException || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException();
    } finally { client.release(); }
  }

  async transitionClient(
    clientRegistrationId: string,
    action: 'approve' | 'activate' | 'suspend',
    body: unknown,
    ifMatch: string | undefined,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = ReasonRequestSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid client transition');
    const expectedRevision = action === 'suspend' ? (ifMatch ? this.parseIfMatch(ifMatch) : null) : this.parseIfMatch(ifMatch);
    if (typeof idempotencyKeyValue !== 'string' || !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)) throw new BadRequestException('A valid Idempotency-Key header is required');
    if (correlationIdValue !== undefined && (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))) throw new BadRequestException('Invalid X-Correlation-ID header');
    if (!this.pool) throw new ServiceUnavailableException();
    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify({ clientRegistrationId, action, ifMatch, reason: parsed.data.reason }));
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
        if (!record.operation_id) throw new ServiceUnavailableException();
        const replay = record.response_status === 200 ? await loadClientByOperation(client, record.operation_id) : await loadAcceptedOperation(client, record.operation_id);
        if (!replay) throw new ServiceUnavailableException();
        await client.query('COMMIT');
        return replay;
      }
      const actorIdentity = await client.query<{ id: string }>(`SELECT identity.id FROM external_subject AS subject_link JOIN monarque_identity AS identity ON identity.id = subject_link.monarque_identity_id WHERE subject_link.issuer = $1 AND subject_link.subject = $2 AND subject_link.status = 'active' AND identity.status = 'active' FOR SHARE OF identity`, [actor.issuer, actor.subject]);
      const actorIdentityId = actorIdentity.rows[0]?.id;
      if (!actorIdentityId) throw new ConflictException('Active control-plane identity is required');
      const currentResult = await client.query<OAuthClientRow>(`SELECT id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at FROM oauth_client_registration WHERE id = $1::uuid FOR UPDATE`, [clientRegistrationId]);
      const current = currentResult.rows[0];
      if (!current) throw new NotFoundException();
      if (expectedRevision !== null && current.revision !== expectedRevision) throw new ConflictException('If-Match does not match the current client revision');
      const allowed = action === 'approve' ? current.status === 'pending_review' : action === 'activate' ? current.status === 'approved' : ['approved', 'provisioning', 'active'].includes(current.status);
      if (!allowed) throw new ConflictException('Client state does not allow this transition');
      const nextStatus: OAuthClientRow['status'] = action === 'approve' ? 'approved' : action === 'activate' ? 'provisioning' : 'suspended';
      const changed = await client.query<OAuthClientRow>(`UPDATE oauth_client_registration SET status = $2, approved_by = CASE WHEN $2 = 'approved' THEN $3::uuid ELSE approved_by END, approved_at = CASE WHEN $2 = 'approved' THEN now() ELSE approved_at END, revision = revision + 1, updated_at = now() WHERE id = $1::uuid RETURNING id, application_id, client_id, client_type, grant_type, audience, redirect_uris, allowed_scopes, status, revision, created_at`, [clientRegistrationId, nextStatus, actorIdentityId]);
      const operationId = randomUUID();
      const eventType = action === 'approve' ? 'client.approved' : action === 'activate' ? 'client.provision.requested' : 'client.suspended';
      await client.query(`INSERT INTO control_operation (id, operation_type, target_type, target_id, status, correlation_id, created_by, completed_at) VALUES ($1::uuid, $2, 'oauth_client_registration', $3, 'succeeded', $4, $5::uuid, now())`, [operationId, `client.${action}`, clientRegistrationId, correlationId, actorIdentityId]);
      await client.query(`INSERT INTO audit_event (id, event_type, actor_identity_id, target_type, target_id, outcome, reason_code, correlation_id, safe_metadata) VALUES ($1::uuid, $2, $3::uuid, 'oauth_client_registration', $4, 'succeeded', $5, $6, '{}'::jsonb)`, [randomUUID(), eventType, actorIdentityId, clientRegistrationId, `client_${action}`, correlationId]);
      await client.query(`INSERT INTO outbox_event (id, operation_id, event_type, schema_version, payload_minimal, state) VALUES ($1::uuid, $2::uuid, $3, 1, $4::jsonb, 'pending')`, [randomUUID(), operationId, eventType, JSON.stringify({ clientRegistrationId, applicationId: current.application_id, status: nextStatus })]);
      const responseStatus = action === 'approve' ? 200 : 202;
      await client.query(`UPDATE idempotency_record SET response_status = $3, operation_id = $4::uuid WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`, [actorKeyHash, idempotencyKeyHash, responseStatus, operationId]);
      await client.query('COMMIT');
      return responseStatus === 200 ? presentClient(changed.rows[0]!) : acceptedOperation(operationId, correlationId);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException || error instanceof UnprocessableEntityException || error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException();
    } finally { client.release(); }
  }

  private parseIfMatch(value: string | undefined): number {
    if (typeof value !== 'string') throw new BadRequestException('If-Match header is required');
    const match = /^(?:W\/)?"([1-9][0-9]*)"$/.exec(value.trim());
    if (!match) throw new BadRequestException('Invalid If-Match header');
    return Number(match[1]);
  }

  async grantAccess(
    applicationId: string,
    identityId: string,
    body: unknown,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = GrantRequestSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid access grant request');
    return this.mutateAccessGrant('grant', applicationId, identityId, parsed.data, actor, idempotencyKeyValue, correlationIdValue);
  }

  async revokeAccess(
    applicationId: string,
    identityId: string,
    body: unknown,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = ReasonRequestSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid access grant revocation');
    return this.mutateAccessGrant('revoke', applicationId, identityId, { reason: parsed.data.reason }, actor, idempotencyKeyValue, correlationIdValue);
  }

  private async mutateAccessGrant(
    action: 'grant' | 'revoke',
    applicationId: string,
    identityId: string,
    request: { reason: string; expiresAt?: string | null | undefined },
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    if (typeof idempotencyKeyValue !== 'string' || !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)) {
      throw new BadRequestException('A valid Idempotency-Key header is required');
    }
    if (
      correlationIdValue !== undefined &&
      (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))
    ) {
      throw new BadRequestException('Invalid X-Correlation-ID header');
    }
    const expiresAt = request.expiresAt === undefined || request.expiresAt === null
      ? null
      : new Date(request.expiresAt);
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      throw new UnprocessableEntityException('expiresAt must be in the future');
    }
    if (!this.pool) throw new ServiceUnavailableException();

    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify({ action, applicationId, identityId, reason: request.reason, expiresAt: expiresAt?.toISOString() ?? null }));
    const correlationId = correlationIdValue ?? randomUUID();
    let client: PoolClient;
    try {
      client = await this.pool.connect();
    } catch {
      throw new ServiceUnavailableException();
    }

    try {
      await client.query('BEGIN');
      await client.query(
        `DELETE FROM idempotency_record WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 AND expires_at <= now()`,
        [actorKeyHash, idempotencyKeyHash],
      );
      const claimed = await client.query(
        `INSERT INTO idempotency_record
           (id, actor_key_hash, idempotency_key_hash, request_hash, expires_at)
         VALUES ($1::uuid, $2, $3, $4, now() + interval '24 hours')
         ON CONFLICT (actor_key_hash, idempotency_key_hash) DO NOTHING RETURNING id`,
        [randomUUID(), actorKeyHash, idempotencyKeyHash, requestHash],
      );
      if (claimed.rowCount !== 1) {
        const existing = await client.query<{ request_hash: string; response_status: number | null; operation_id: string | null }>(
          `SELECT request_hash, response_status, operation_id FROM idempotency_record
           WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 FOR UPDATE`,
          [actorKeyHash, idempotencyKeyHash],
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
         FOR SHARE OF identity`,
        [actor.issuer, actor.subject],
      );
      const actorIdentityId = actorIdentity.rows[0]?.id;
      if (!actorIdentityId) throw new ConflictException('Active control-plane identity is required');

      const application = await client.query<{ status: ApplicationRow['status'] }>(
        `SELECT status FROM application_registration WHERE id = $1::uuid FOR SHARE`, [applicationId],
      );
      if (!application.rows[0]) throw new NotFoundException();
      if (application.rows[0].status !== 'approved' && application.rows[0].status !== 'active') {
        throw new ConflictException('Application state does not allow access grants');
      }
      const identity = await client.query<{ id: string }>(
        `SELECT id FROM monarque_identity WHERE id = $1::uuid AND status = 'active' FOR SHARE`, [identityId],
      );
      if (!identity.rows[0]) throw new NotFoundException();

      const current = await client.query<{ id: string }>(
        `SELECT id FROM application_access_grant
         WHERE application_id = $1::uuid AND monarque_identity_id = $2::uuid AND status = 'active'
         FOR UPDATE`, [applicationId, identityId],
      );
      if (action === 'grant' && current.rows[0]) throw new ConflictException('Application access is already granted');
      if (action === 'revoke' && !current.rows[0]) throw new NotFoundException();

      const grantId = action === 'grant' ? randomUUID() : current.rows[0]!.id;
      if (action === 'grant') {
        await client.query(
          `INSERT INTO application_access_grant
             (id, application_id, monarque_identity_id, status, reason_code, granted_by, expires_at)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 'active', 'application_access_granted', $4::uuid, $5::timestamptz)`,
          [grantId, applicationId, identityId, actorIdentityId, expiresAt?.toISOString() ?? null],
        );
      } else {
        await client.query(
          `UPDATE application_access_grant SET status = 'revoked', revoked_at = now(), revoked_by = $3::uuid
           WHERE id = $1::uuid AND application_id = $2::uuid`, [grantId, applicationId, actorIdentityId],
        );
      }
      const operationId = randomUUID();
      const eventType = action === 'grant' ? 'application.access_granted' : 'application.access_revoked';
      await client.query(
        `INSERT INTO control_operation
           (id, operation_type, target_type, target_id, status, correlation_id, created_by, completed_at)
         VALUES ($1::uuid, $2, 'application_access_grant', $3, 'succeeded', $4, $5::uuid, now())`,
        [operationId, eventType, grantId, correlationId, actorIdentityId],
      );
      await client.query(
        `INSERT INTO audit_event
           (id, event_type, actor_identity_id, target_type, target_id, outcome, reason_code, correlation_id, safe_metadata)
         VALUES ($1::uuid, $2, $3::uuid, 'application_access_grant', $4, 'succeeded', $5, $6, $7::jsonb)`,
        [randomUUID(), eventType, actorIdentityId, grantId, action === 'grant' ? 'application_access_granted' : 'application_access_revoked', correlationId,
          JSON.stringify({ applicationId, identityId })],
      );
      await client.query(
        `INSERT INTO outbox_event (id, operation_id, event_type, schema_version, payload_minimal, state)
         VALUES ($1::uuid, $2::uuid, $3, 1, $4::jsonb, 'pending')`,
        [randomUUID(), operationId, eventType, JSON.stringify({ applicationId, identityId, grantId, status: action === 'grant' ? 'active' : 'revoked' })],
      );
      await client.query(
        `UPDATE idempotency_record SET response_status = 202, operation_id = $3::uuid
         WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`, [actorKeyHash, idempotencyKeyHash, operationId],
      );
      await client.query('COMMIT');
      return acceptedOperation(operationId, correlationId);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException || error instanceof UnprocessableEntityException || error instanceof ServiceUnavailableException) throw error;
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') throw new ConflictException('Application access is already granted');
      throw new ServiceUnavailableException();
    } finally {
      client.release();
    }
  }

  async register(
    body: unknown,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = ApplicationCreateSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid application registration');
    const request = parsed.data;
    if (
      typeof idempotencyKeyValue !== 'string' ||
      !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)
    ) {
      throw new BadRequestException('A valid Idempotency-Key header is required');
    }
    if (
      correlationIdValue !== undefined &&
      (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))
    ) {
      throw new BadRequestException('Invalid X-Correlation-ID header');
    }
    if (!this.pool) throw new ServiceUnavailableException();

    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify(request));
    const correlationId = correlationIdValue ?? randomUUID();
    let client: PoolClient;
    try {
      client = await this.pool.connect();
    } catch {
      throw new ServiceUnavailableException();
    }

    try {
      await client.query('BEGIN');
      await client.query(
        `DELETE FROM idempotency_record
         WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 AND expires_at <= now()`,
        [actorKeyHash, idempotencyKeyHash],
      );
      const claimed = await client.query(
        `INSERT INTO idempotency_record
           (id, actor_key_hash, idempotency_key_hash, request_hash, expires_at)
         VALUES ($1::uuid, $2, $3, $4, now() + interval '24 hours')
         ON CONFLICT (actor_key_hash, idempotency_key_hash) DO NOTHING
         RETURNING id`,
        [randomUUID(), actorKeyHash, idempotencyKeyHash, requestHash],
      );

      if (claimed.rowCount !== 1) {
        const existing = await client.query<{
          request_hash: string;
          response_status: number | null;
          operation_id: string | null;
        }>(
          `SELECT record.request_hash, record.response_status, operation.id AS operation_id
           FROM idempotency_record AS record
           LEFT JOIN control_operation AS operation ON operation.id = record.operation_id
           WHERE record.actor_key_hash = $1 AND record.idempotency_key_hash = $2
           FOR UPDATE OF record`,
          [actorKeyHash, idempotencyKeyHash],
        );
        const record = existing.rows[0];
        if (!record || record.request_hash !== requestHash) {
          throw new ConflictException('Idempotency key was already used with a different request');
        }
        if (record.response_status !== 201 || !record.operation_id) {
          throw new ServiceUnavailableException();
        }
        const replay = await loadHistoricalApplication(client, record.operation_id);
        if (!replay) throw new ServiceUnavailableException();
        await client.query('COMMIT');
        return replay;
      }

      const actorIdentity = await client.query<{ id: string }>(
        `SELECT identity.id
         FROM external_subject AS subject_link
         JOIN monarque_identity AS identity
           ON identity.id = subject_link.monarque_identity_id
         WHERE subject_link.issuer = $1 AND subject_link.subject = $2
           AND subject_link.status = 'active' AND identity.status = 'active'
         FOR SHARE OF identity`,
        [actor.issuer, actor.subject],
      );
      const actorIdentityId = actorIdentity.rows[0]?.id;
      if (!actorIdentityId) throw new ConflictException('Active control-plane identity is required');

      const applicationId = randomUUID();
      const created = await client.query<ApplicationRow>(
        `INSERT INTO application_registration
           (id, slug, display_name, environment, status, access_policy, created_by)
         VALUES ($1::uuid, $2, $3, $4, 'pending_review', $5, $6::uuid)
         RETURNING ${APPLICATION_FIELDS}`,
        [applicationId, request.slug, request.displayName, request.environment, request.accessPolicy, actorIdentityId],
      );
      const operationId = randomUUID();
      await client.query(
        `INSERT INTO control_operation
           (id, operation_type, target_type, target_id, status, correlation_id,
            created_by, completed_at)
         VALUES ($1::uuid, 'application.register', 'application', $2, 'succeeded', $3, $4::uuid, now())`,
        [operationId, applicationId, correlationId, actorIdentityId],
      );
      await client.query(
        `INSERT INTO audit_event
           (id, event_type, actor_identity_id, target_type, target_id, outcome,
            reason_code, correlation_id, safe_metadata)
         VALUES ($1::uuid, 'application.registration.requested', $2::uuid,
            'application', $3, 'succeeded', 'application_registration_requested', $4, $5::jsonb)`,
        [randomUUID(), actorIdentityId, applicationId, correlationId, JSON.stringify({ environment: request.environment })],
      );
      await client.query(
        `INSERT INTO outbox_event
           (id, operation_id, event_type, schema_version, payload_minimal, state)
         VALUES ($1::uuid, $2::uuid, 'application.registration.requested', 1, $3::jsonb, 'pending')`,
        [randomUUID(), operationId, JSON.stringify({ applicationId })],
      );
      await client.query(
        `UPDATE idempotency_record
         SET response_status = 201, operation_id = $3::uuid
         WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`,
        [actorKeyHash, idempotencyKeyHash, operationId],
      );
      await client.query('COMMIT');
      return present(created.rows[0]!);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof UnprocessableEntityException || error instanceof ServiceUnavailableException) {
        throw error;
      }
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
        throw new ConflictException('An application with this slug and environment already exists');
      }
      throw new ServiceUnavailableException();
    } finally {
      client.release();
    }
  }

  async transition(
    applicationId: string,
    action: 'approve' | 'activate' | 'suspend',
    body: unknown,
    actor: AuthenticatedPrincipal,
    idempotencyKeyValue?: string,
    correlationIdValue?: string,
  ) {
    const parsed = ReasonRequestSchema.safeParse(body);
    if (!parsed.success) throw new UnprocessableEntityException('Invalid application transition');
    if (typeof idempotencyKeyValue !== 'string' || !/^[\x21-\x7e]{16,128}$/.test(idempotencyKeyValue)) {
      throw new BadRequestException('A valid Idempotency-Key header is required');
    }
    if (
      correlationIdValue !== undefined &&
      (correlationIdValue.length < 8 || correlationIdValue.length > 128 || /[\x00-\x1f\x7f]/.test(correlationIdValue))
    ) {
      throw new BadRequestException('Invalid X-Correlation-ID header');
    }
    if (!this.pool) throw new ServiceUnavailableException();

    const actorKeyHash = digest(`${actor.issuer}\u0000${actor.subject}`);
    const idempotencyKeyHash = digest(idempotencyKeyValue);
    const requestHash = digest(JSON.stringify({ applicationId, action, reason: parsed.data.reason }));
    const correlationId = correlationIdValue ?? randomUUID();
    let client: PoolClient;
    try {
      client = await this.pool.connect();
    } catch {
      throw new ServiceUnavailableException();
    }

    try {
      await client.query('BEGIN');
      await client.query(
        `DELETE FROM idempotency_record
         WHERE actor_key_hash = $1 AND idempotency_key_hash = $2 AND expires_at <= now()`,
        [actorKeyHash, idempotencyKeyHash],
      );
      const claimed = await client.query(
        `INSERT INTO idempotency_record
           (id, actor_key_hash, idempotency_key_hash, request_hash, expires_at)
         VALUES ($1::uuid, $2, $3, $4, now() + interval '24 hours')
         ON CONFLICT (actor_key_hash, idempotency_key_hash) DO NOTHING
         RETURNING id`,
        [randomUUID(), actorKeyHash, idempotencyKeyHash, requestHash],
      );
      if (claimed.rowCount !== 1) {
        const existing = await client.query<{ request_hash: string; response_status: number | null; target_id: string | null; operation_id: string | null }>(
          `SELECT record.request_hash, record.response_status, operation.target_id, operation.id AS operation_id
           FROM idempotency_record AS record
           LEFT JOIN control_operation AS operation ON operation.id = record.operation_id
           WHERE record.actor_key_hash = $1 AND record.idempotency_key_hash = $2
           FOR UPDATE OF record`,
          [actorKeyHash, idempotencyKeyHash],
        );
        const record = existing.rows[0];
        if (!record || record.request_hash !== requestHash) {
          throw new ConflictException('Idempotency key was already used with a different request');
        }
        if (record.response_status !== 200 || record.target_id !== applicationId || !record.operation_id) {
          throw new ServiceUnavailableException();
        }
        const replay = await loadHistoricalApplication(client, record.operation_id);
        if (!replay) throw new ServiceUnavailableException();
        await client.query('COMMIT');
        return replay;
      }

      const actorIdentity = await client.query<{ id: string }>(
        `SELECT identity.id
         FROM external_subject AS subject_link
         JOIN monarque_identity AS identity
           ON identity.id = subject_link.monarque_identity_id
         WHERE subject_link.issuer = $1 AND subject_link.subject = $2
           AND subject_link.status = 'active' AND identity.status = 'active'
         FOR SHARE OF identity`,
        [actor.issuer, actor.subject],
      );
      const actorIdentityId = actorIdentity.rows[0]?.id;
      if (!actorIdentityId) throw new ConflictException('Active control-plane identity is required');

      const current = await client.query<ApplicationRow>(
        `SELECT ${APPLICATION_FIELDS} FROM application_registration WHERE id = $1::uuid FOR UPDATE`,
        [applicationId],
      );
      const application = current.rows[0];
      if (!application) throw new NotFoundException();
      if (action === 'activate') {
        const readyClient = await client.query<{ id: string }>(
          `SELECT id FROM oauth_client_registration
           WHERE application_id = $1::uuid AND status = 'active' LIMIT 1 FOR SHARE`, [applicationId],
        );
        if (!readyClient.rows[0]) throw new ConflictException('An active OAuth client is required before application activation');
      }
      const allowed = action === 'approve'
        ? application.status === 'pending_review'
        : action === 'activate'
          ? application.status === 'approved'
          : application.status === 'approved' || application.status === 'active';
      if (!allowed) throw new ConflictException('Application state does not allow this transition');

      const nextStatus = action === 'approve' ? 'approved' : action === 'activate' ? 'active' : 'suspended';
      const changed = await client.query<ApplicationRow>(
        `UPDATE application_registration
         SET status = $2,
             approved_by = CASE WHEN $2 = 'approved' THEN $3::uuid ELSE approved_by END,
             approved_at = CASE WHEN $2 = 'approved' THEN now() ELSE approved_at END,
             version = version + 1,
             updated_at = now()
         WHERE id = $1::uuid
         RETURNING ${APPLICATION_FIELDS}`,
        [applicationId, nextStatus, actorIdentityId],
      );
      const operationId = randomUUID();
      const eventType = action === 'approve' ? 'application.approved' : action === 'activate' ? 'application.activated' : 'application.suspended';
      await client.query(
        `INSERT INTO control_operation
           (id, operation_type, target_type, target_id, status, correlation_id,
            created_by, completed_at)
         VALUES ($1::uuid, $2, 'application', $3, 'succeeded', $4, $5::uuid, now())`,
        [operationId, `application.${action}`, applicationId, correlationId, actorIdentityId],
      );
      await client.query(
        `INSERT INTO audit_event
           (id, event_type, actor_identity_id, target_type, target_id, outcome,
            reason_code, correlation_id, safe_metadata)
         VALUES ($1::uuid, $2, $3::uuid, 'application', $4, 'succeeded', $5, $6, $7::jsonb)`,
        [randomUUID(), eventType, actorIdentityId, applicationId,
          action === 'approve' ? 'application_approved' : action === 'activate' ? 'application_activated' : 'application_suspended', correlationId,
          JSON.stringify({ environment: application.environment })],
      );
      await client.query(
        `INSERT INTO outbox_event
           (id, operation_id, event_type, schema_version, payload_minimal, state)
         VALUES ($1::uuid, $2::uuid, $3, 1, $4::jsonb, 'pending')`,
        [randomUUID(), operationId, eventType, JSON.stringify({ applicationId, status: nextStatus })],
      );
      await client.query(
        `UPDATE idempotency_record
         SET response_status = 200, operation_id = $3::uuid
         WHERE actor_key_hash = $1 AND idempotency_key_hash = $2`,
        [actorKeyHash, idempotencyKeyHash, operationId],
      );
      await client.query('COMMIT');
      return present(changed.rows[0]!);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (
        error instanceof ConflictException || error instanceof BadRequestException ||
        error instanceof NotFoundException || error instanceof UnprocessableEntityException ||
        error instanceof ServiceUnavailableException
      ) throw error;
      throw new ServiceUnavailableException();
    } finally {
      client.release();
    }
  }

  async list(limitValue?: string, cursorValue?: string) {
    const limit = parsePageLimit(limitValue);
    const cursor = decodePageCursor(cursorValue);
    if (!this.pool) throw new ServiceUnavailableException();

    try {
      const result = cursor
        ? await this.pool.query<ApplicationRow>(
            `SELECT ${APPLICATION_FIELDS} FROM application_registration
             WHERE (created_at, id) < ($1::timestamptz, $2::uuid)
             ORDER BY created_at DESC, id DESC LIMIT $3`,
            [cursor.createdAt, cursor.id, limit + 1],
          )
        : await this.pool.query<ApplicationRow>(
            `SELECT ${APPLICATION_FIELDS} FROM application_registration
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
      const result = await this.pool.query<ApplicationRow>(
        `SELECT ${APPLICATION_FIELDS} FROM application_registration WHERE id = $1::uuid`,
        [id],
      );
      if (!result.rows[0]) throw new NotFoundException();
      return present(result.rows[0]);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException();
    }
  }
}
