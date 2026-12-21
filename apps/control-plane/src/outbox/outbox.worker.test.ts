import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Pool } from 'pg';
import { OutboxWorker } from './outbox.worker.js';
import type { KeycloakAdminClient } from '../keycloak/keycloak-admin.client.js';

const issuer = 'https://auth.example.test/realms/monarque-ci';
const identityId = '11111111-1111-4111-8111-111111111111';
const applicationId = '22222222-2222-4222-8222-222222222222';
const eventId = '33333333-3333-4333-8333-333333333333';

interface SyntheticRow {
  id: string;
  event_type: string;
  payload_minimal: Record<string, unknown>;
  attempts: number;
}

interface SyntheticPoolOptions {
  row: SyntheticRow;
  subject?: string | null;
  slug?: string | null;
}

class ClientSyntheticPool {
  readonly stateUpdates: Array<{ state: string }> = [];
  readonly clientUpdates: string[] = [];
  constructor(private readonly row: SyntheticRow, private readonly client: Record<string, unknown>) {}

  async connect() {
    return {
      query: async <T = unknown>(text: string): Promise<{ rows: T[] }> => {
        if (text === 'BEGIN' || text === 'COMMIT' || text === 'ROLLBACK') return { rows: [] as T[] };
        if (text.includes('SELECT id, event_type, payload_minimal')) return { rows: [this.row] as T[] };
        return { rows: [] as T[] };
      },
      release: () => undefined,
    };
  }

  async query<T = unknown>(text: string, values: unknown[] = []): Promise<{ rows: T[] }> {
    if (text.includes('FROM oauth_client_registration WHERE id')) return { rows: [this.client] as T[] };
    if (text.includes("SET status = 'active'")) {
      this.clientUpdates.push(String(values[0]));
      return { rows: [] as T[] };
    }
    if (text.includes("SET state = 'delivered'")) {
      this.stateUpdates.push({ state: 'delivered' });
      return { rows: [] as T[] };
    }
    return { rows: [] as T[] };
  }
}

class SyntheticPool {
  readonly stateUpdates: Array<{ state: string; errorCode?: string; delaySeconds?: number }> = [];
  readonly queries: string[] = [];
  private readonly options: SyntheticPoolOptions;

  constructor(options: SyntheticPoolOptions) {
    this.options = options;
  }

  async connect() {
    return {
      query: async <T = unknown>(text: string): Promise<{ rows: T[] }> => {
        this.queries.push(text);
        if (text === 'BEGIN' || text === 'COMMIT' || text === 'ROLLBACK') return { rows: [] as T[] };
        if (text.includes('SELECT id, event_type, payload_minimal')) return { rows: [this.options.row] as T[] };
        return { rows: [] as T[] };
      },
      release: () => undefined,
    };
  }

  async query<T = unknown>(text: string, values: unknown[] = []): Promise<{ rows: T[] }> {
    this.queries.push(text);
    if (text.includes('SELECT subject FROM external_subject')) {
      return { rows: this.options.subject ? [{ subject: this.options.subject }] as T[] : [] };
    }
    if (text.includes('SELECT slug FROM application_registration')) {
      return { rows: this.options.slug ? [{ slug: this.options.slug }] as T[] : [] };
    }
    if (text.includes("SET state = 'delivered'")) {
      this.stateUpdates.push({ state: 'delivered' });
      return { rows: [] as T[] };
    }
    if (text.includes('SET state = $2')) {
      this.stateUpdates.push({
        state: String(values[1]),
        delaySeconds: Number(values[2]),
        errorCode: String(values[3]),
      });
      return { rows: [] as T[] };
    }
    return { rows: [] as T[] };
  }
}

function workerFixture(options: SyntheticPoolOptions, keycloak: Partial<KeycloakAdminClient>) {
  const pool = new SyntheticPool(options);
  const worker = new OutboxWorker(
    pool as unknown as Pool,
    keycloak as KeycloakAdminClient,
    true,
    1_000,
  );
  return { pool, worker };
}

test('delivers an access grant as an idempotent Keycloak realm-role assignment', async () => {
  const roleCalls: Array<{ subject: string; role: string; enabled: boolean }> = [];
  const { pool, worker } = workerFixture({
    row: {
      id: eventId,
      event_type: 'application.access_granted',
      payload_minimal: { identityId, applicationId },
      attempts: 0,
    },
    subject: 'keycloak-subject-1',
    slug: 'siper',
  }, {
    configuredIssuer: issuer,
    setRealmRole: async (subject, role, enabled) => { roleCalls.push({ subject, role, enabled }); },
  });

  assert.equal(await worker.processOnce(), 1);
  assert.deepEqual(roleCalls, [{ subject: 'keycloak-subject-1', role: 'siper:access', enabled: true }]);
  assert.deepEqual(pool.stateUpdates, [{ state: 'delivered' }]);
});

test('retries a provider failure with a safe error code and bounded delay', async () => {
  const { pool, worker } = workerFixture({
    row: {
      id: eventId,
      event_type: 'identity.suspended',
      payload_minimal: { identityId },
      attempts: 0,
    },
    subject: 'keycloak-subject-1',
  }, {
    configuredIssuer: issuer,
    setUserEnabled: async () => { throw new Error('provider_unavailable'); },
  });

  assert.equal(await worker.processOnce(), 1);
  assert.deepEqual(pool.stateUpdates, [{ state: 'pending', delaySeconds: 2, errorCode: 'provider_unavailable' }]);
});

test('moves the eighth failed delivery to dead letter without leaking the provider message', async () => {
  const { pool, worker } = workerFixture({
    row: {
      id: eventId,
      event_type: 'identity.suspended',
      payload_minimal: { identityId },
      attempts: 7,
    },
    subject: 'keycloak-subject-1',
  }, {
    configuredIssuer: issuer,
    setUserEnabled: async () => { throw new Error('sensitive upstream response body'); },
  });

  assert.equal(await worker.processOnce(), 1);
  assert.deepEqual(pool.stateUpdates, [{ state: 'dead_letter', delaySeconds: 0, errorCode: 'provider_unavailable' }]);
  assert.doesNotMatch(JSON.stringify(pool.stateUpdates), /sensitive upstream/);
});

test('disabled worker does not connect to the database', async () => {
  let connected = false;
  const pool = {
    connect: async () => { connected = true; throw new Error('must not connect'); },
  } as unknown as Pool;
  const worker = new OutboxWorker(pool, {} as KeycloakAdminClient, false, 1_000);

  assert.equal(await worker.processOnce(), 0);
  assert.equal(connected, false);
});

test('provisions a public client and marks the registration active after provider success', async () => {
  const clientRegistrationId = '44444444-4444-4444-8444-444444444444';
  const pool = new ClientSyntheticPool({
    id: eventId,
    event_type: 'client.provision.requested',
    payload_minimal: { clientRegistrationId },
    attempts: 0,
  }, {
    id: clientRegistrationId,
    application_id: applicationId,
    client_id: 'siper-web',
    client_type: 'public_pkce',
    grant_type: 'authorization_code',
    audience: 'siper-api',
    redirect_uris: ['https://siper.example.test/callback'],
    allowed_scopes: ['openid', 'siper:access'],
    credential_secret_ref: null,
    status: 'provisioning',
  });
  const calls: unknown[] = [];
  const worker = new OutboxWorker(pool as unknown as Pool, {
    configuredIssuer: issuer,
    ensureClient: async (input: unknown) => { calls.push(input); return { id: 'keycloak-client-123' }; },
  } as unknown as KeycloakAdminClient, true, 1_000);

  assert.equal(await worker.processOnce(), 1);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    clientId: 'siper-web',
    clientType: 'public_pkce',
    grantType: 'authorization_code',
    audience: 'siper-api',
    redirectUris: ['https://siper.example.test/callback'],
    allowedScopes: ['openid', 'siper:access'],
    clientSecret: null,
  });
  assert.deepEqual(pool.clientUpdates, [clientRegistrationId]);
  assert.deepEqual(pool.stateUpdates, [{ state: 'delivered' }]);
});

test('provisions a confidential service only from the external secret boundary', async () => {
  const clientRegistrationId = '55555555-5555-4555-8555-555555555555';
  const secretReference = 'env://oauth-client/siper-service';
  const pool = new ClientSyntheticPool({
    id: eventId,
    event_type: 'client.provision.requested',
    payload_minimal: { clientRegistrationId },
    attempts: 0,
  }, {
    id: clientRegistrationId,
    application_id: applicationId,
    client_id: 'siper-service',
    client_type: 'confidential_service',
    grant_type: 'client_credentials',
    audience: 'siper-api',
    redirect_uris: [],
    allowed_scopes: ['siper:service'],
    credential_secret_ref: secretReference,
    status: 'provisioning',
  });
  let receivedSecret: unknown;
  const worker = new OutboxWorker(pool as unknown as Pool, {
    configuredIssuer: issuer,
    ensureClient: async (input: { clientSecret?: string | null }) => { receivedSecret = input.clientSecret; return { id: 'keycloak-client-456' }; },
  } as unknown as KeycloakAdminClient, true, 1_000, {
    get: (reference: string) => reference === secretReference ? 'synthetic-service-secret-123' : null,
  } as never);

  assert.equal(await worker.processOnce(), 1);
  assert.equal(receivedSecret, 'synthetic-service-secret-123');
  assert.deepEqual(pool.clientUpdates, [clientRegistrationId]);
  assert.deepEqual(pool.stateUpdates, [{ state: 'delivered' }]);
});
