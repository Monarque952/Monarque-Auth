import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';
import { KeycloakAdminClient } from '../keycloak/keycloak-admin.client.js';
import { OAuthClientSecretStore } from '../secrets/oauth-client-secret.store.js';

interface OutboxRow {
  id: string;
  event_type: string;
  payload_minimal: Record<string, unknown>;
  attempts: number;
}

interface ClientOutboxRow {
  id: string;
  application_id: string;
  client_id: string;
  client_type: 'confidential_bff' | 'public_pkce' | 'confidential_service';
  grant_type: 'authorization_code' | 'client_credentials';
  audience: string;
  redirect_uris: unknown;
  allowed_scopes: unknown;
  credential_secret_ref: string | null;
  status: 'draft' | 'pending_review' | 'approved' | 'provisioning' | 'active' | 'suspended' | 'retired';
}

const DELIVERABLE_EVENTS = new Set([
  'identity.provision.requested',
  'identity.suspended',
  'identity.restored',
  'identity.sessions_revoked',
  'application.registration.requested',
  'application.approved',
  'application.activated',
  'application.suspended',
  'application.access_granted',
  'application.access_revoked',
  'client.registration.requested',
  'client.revised',
  'client.approved',
  'client.provision.requested',
  'client.suspended',
]);

@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorker.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    @Inject(DATABASE_POOL) private readonly pool: DatabasePool,
    private readonly keycloak: KeycloakAdminClient,
    private readonly enabled: boolean,
    private readonly pollMs: number,
    private readonly secretStore: OAuthClientSecretStore | null = null,
  ) {}

  onModuleInit() {
    if (!this.enabled || !this.pool) return;
    this.timer = setInterval(() => { void this.processOnce(); }, this.pollMs);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async processOnce(): Promise<number> {
    if (!this.enabled || !this.pool || this.running) return 0;
    this.running = true;
    try {
      const rows = await this.claimBatch();
      for (const row of rows) await this.deliver(row);
      return rows.length;
    } catch (error) {
      this.logger.warn(`Outbox polling failed (${safeErrorCode(error)})`);
      return 0;
    } finally {
      this.running = false;
    }
  }

  private async claimBatch(): Promise<OutboxRow[]> {
    const client = await this.pool!.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query<OutboxRow>(
        `SELECT id, event_type, payload_minimal, attempts
         FROM outbox_event
         WHERE (state = 'pending' OR (state = 'delivering' AND next_attempt_at <= now()))
           AND next_attempt_at <= now()
           AND event_type = ANY($1::text[])
         ORDER BY next_attempt_at, created_at
         FOR UPDATE SKIP LOCKED LIMIT 10`,
        [[...DELIVERABLE_EVENTS]],
      );
      if (result.rows.length) {
        await client.query(
          `UPDATE outbox_event SET state = 'delivering', attempts = attempts + 1,
             next_attempt_at = now() + interval '5 minutes'
           WHERE id = ANY($1::uuid[])`, [result.rows.map((row) => row.id)],
        );
      }
      await client.query('COMMIT');
      return result.rows;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async deliver(row: OutboxRow) {
    try {
      if (row.event_type.startsWith('identity.')) {
        await this.deliverIdentity(row);
      } else if (row.event_type.startsWith('application.access_')) {
        await this.deliverGrant(row);
      } else if (row.event_type.startsWith('application.')) {
        await this.deliverApplication(row);
      } else {
        await this.deliverClient(row);
      }
      await this.pool!.query(
        `UPDATE outbox_event SET state = 'delivered', delivered_at = now(), last_safe_error_code = NULL
         WHERE id = $1::uuid AND state = 'delivering'`, [row.id],
      );
    } catch (error) {
      const attempts = row.attempts + 1;
      const terminal = attempts >= 8;
      const delaySeconds = Math.min(3600, 2 ** Math.min(attempts, 10));
      await this.pool!.query(
        `UPDATE outbox_event
         SET state = $2, next_attempt_at = now() + ($3 || ' seconds')::interval,
             last_safe_error_code = $4
         WHERE id = $1::uuid AND state = 'delivering'`,
        [row.id, terminal ? 'dead_letter' : 'pending', terminal ? 0 : delaySeconds, safeErrorCode(error)],
      );
      this.logger.warn(`Outbox event ${row.id} ${terminal ? 'dead-lettered' : 'scheduled for retry'} (${safeErrorCode(error)})`);
    }
  }

  private async deliverIdentity(row: OutboxRow) {
    const identityId = readUuid(row.payload_minimal.identityId);
    if (!identityId) throw new Error('invalid_identity_payload');
    if (row.event_type === 'identity.provision.requested') {
      const subject = await this.subjectFor(identityId, true);
      if (!subject) throw new Error('identity_subject_not_found');
      return;
    }
    const subject = await this.subjectFor(identityId);
    if (!subject) throw new Error('identity_subject_not_found');
    if (row.event_type === 'identity.suspended') {
      await this.keycloak.setUserEnabled(subject.subject, false);
    } else if (row.event_type === 'identity.restored') {
      await this.keycloak.setUserEnabled(subject.subject, true);
    } else if (row.event_type === 'identity.sessions_revoked') {
      await this.keycloak.revokeUserSessions(subject.subject);
    }
  }

  private async deliverApplication(row: OutboxRow) {
    const applicationId = readUuid(row.payload_minimal.applicationId);
    if (!applicationId) throw new Error('invalid_application_payload');
    if (row.event_type !== 'application.suspended') return;
    const clients = await this.pool!.query<{ id: string; client_id: string }>(
      `SELECT id, client_id FROM oauth_client_registration
       WHERE application_id = $1::uuid AND status IN ('active', 'provisioning')`, [applicationId],
    );
    for (const client of clients.rows) {
      await this.keycloak.setClientEnabledByClientId(client.client_id, false);
      await this.pool!.query(
        `UPDATE oauth_client_registration SET status = 'suspended', revision = revision + 1, updated_at = now()
         WHERE id = $1::uuid AND status IN ('active', 'provisioning')`, [client.id],
      );
    }
  }

  private async deliverClient(row: OutboxRow) {
    const clientRegistrationId = readUuid(row.payload_minimal.clientRegistrationId);
    if (!clientRegistrationId) throw new Error('invalid_client_payload');
    const result = await this.pool!.query<ClientOutboxRow>(
      `SELECT id, application_id, client_id, client_type, grant_type, audience,
              redirect_uris, allowed_scopes, credential_secret_ref, status
       FROM oauth_client_registration WHERE id = $1::uuid`, [clientRegistrationId],
    );
    const client = result.rows[0];
    if (!client) throw new Error('client_not_found');
    if (row.event_type === 'client.provision.requested') {
      if (client.status === 'active') return;
      if (client.status !== 'provisioning') throw new Error('client_not_provisioning');
      const redirectUris = Array.isArray(client.redirect_uris)
        ? client.redirect_uris.filter((value): value is string => typeof value === 'string')
        : [];
      const clientSecret = client.client_type === 'public_pkce'
        ? null
        : this.secretStore?.get(client.credential_secret_ref) ?? null;
      if (client.client_type !== 'public_pkce' && !clientSecret) throw new Error('secret_store_not_configured');
      const allowedScopes = Array.isArray(client.allowed_scopes)
        ? client.allowed_scopes.filter((value): value is string => typeof value === 'string')
        : [];
      await this.keycloak.ensureClient({
        clientId: client.client_id,
        clientType: client.client_type,
        grantType: client.grant_type,
        audience: client.audience,
        redirectUris,
        allowedScopes,
        clientSecret,
      });
      await this.pool!.query(
        `UPDATE oauth_client_registration SET status = 'active', revision = revision + 1, updated_at = now()
         WHERE id = $1::uuid AND status = 'provisioning'`, [client.id],
      );
      return;
    }
    if (row.event_type === 'client.suspended') {
      await this.keycloak.setClientEnabledByClientId(client.client_id, false);
      return;
    }
    // Registration, revision and approval are local review events. They are
    // intentionally acknowledged only after their transaction has committed;
    // provider provisioning starts at client.provision.requested.
  }

  private async deliverGrant(row: OutboxRow) {
    const identityId = readUuid(row.payload_minimal.identityId);
    const applicationId = readUuid(row.payload_minimal.applicationId);
    if (!identityId || !applicationId) throw new Error('invalid_grant_payload');
    const subject = await this.subjectFor(identityId);
    if (!subject) throw new Error('identity_subject_not_found');
    const application = await this.pool!.query<{ slug: string }>(
      'SELECT slug FROM application_registration WHERE id = $1::uuid', [applicationId],
    );
    const slug = application.rows[0]?.slug;
    if (!slug) throw new Error('application_not_found');
    await this.keycloak.setRealmRole(subject.subject, `${slug}:access`, row.event_type === 'application.access_granted');
  }

  private async subjectFor(identityId: string, includePending = false): Promise<{ subject: string } | null> {
    const issuer = this.keycloak.configuredIssuer;
    if (!issuer) throw new Error('keycloak_issuer_not_configured');
    const result = await this.pool!.query<{ subject: string }>(
      `SELECT subject FROM external_subject
       WHERE monarque_identity_id = $1::uuid AND issuer = $2
         AND ($3::boolean OR status = 'active')
       ORDER BY linked_at DESC LIMIT 1`, [identityId, issuer, includePending],
    );
    return result.rows[0] ?? null;
  }
}

function readUuid(value: unknown): string | null {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    ? value
    : null;
}

function safeErrorCode(error: unknown): string {
  if (error instanceof Error && /^[a-z0-9_]{1,64}$/.test(error.message)) return error.message;
  return 'provider_unavailable';
}
