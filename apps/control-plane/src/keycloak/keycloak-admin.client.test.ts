import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import {
  KeycloakAdminClient,
  type KeycloakAdminConfiguration,
} from './keycloak-admin.client.js';

const configuration: KeycloakAdminConfiguration = {
  issuer: 'http://127.0.0.1:8080/realms/monarque-siper-g2',
  clientId: 'control-plane-admin',
  clientSecret: 'synthetic-admin-secret',
};

test('requires email verification for a synthetic user and reuses a cached service token', async () => {
  const requests: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.endsWith('/protocol/openid-connect/token')) {
      return new Response(JSON.stringify({ access_token: 'synthetic-service-access-token', expires_in: 300 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/users')) {
      return new Response(null, {
        status: 201,
        headers: { location: `${url}/synthetic-user-123` },
      });
    }
    return new Response(null, { status: 204 });
  };
  const client = new KeycloakAdminClient(configuration, fetcher);

  const user = await client.createUser({ email: 'synthetic@example.test' });
  await client.sendVerificationEmail(user.id);
  await client.setUserEnabled(user.id, false);
  await client.revokeUserSessions(user.id);

  assert.deepEqual(user, { id: 'synthetic-user-123' });
  assert.equal(requests.filter((request) => request.url.endsWith('/protocol/openid-connect/token')).length, 1);
  assert.equal(requests.filter((request) => request.url.includes('/admin/realms/monarque-siper-g2/')).length, 4);
  const createRequest = requests.find((request) => request.url.endsWith('/users'));
  assert.ok(createRequest?.init?.body);
  assert.deepEqual(JSON.parse(String(createRequest.init.body)), {
    username: 'synthetic@example.test',
    email: 'synthetic@example.test',
    emailVerified: false,
    enabled: true,
    requiredActions: ['VERIFY_EMAIL'],
  });
  assert.equal(String(createRequest?.init?.headers && new Headers(createRequest.init.headers).get('authorization')),
    'Bearer synthetic-service-access-token');
});

test('refreshes a rejected service token once and never exposes provider error bodies', async () => {
  let tokenCount = 0;
  let adminCount = 0;
  const fetcher: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/protocol/openid-connect/token')) {
      tokenCount += 1;
      return new Response(JSON.stringify({ access_token: `synthetic-token-value-${tokenCount}`, expires_in: 300 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    adminCount += 1;
    return adminCount === 1
      ? new Response('synthetic provider error detail', { status: 401 })
      : new Response(null, { status: 204 });
  };
  const client = new KeycloakAdminClient(configuration, fetcher);
  await client.setUserEnabled('synthetic-user-123', false);
  assert.equal(tokenCount, 2);
  assert.equal(adminCount, 2);

  const rejected = new KeycloakAdminClient(configuration, async (input) => {
    if (String(input).endsWith('/protocol/openid-connect/token')) {
      return new Response(JSON.stringify({ access_token: 'synthetic-service-token-123', expires_in: 300 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('sensitive upstream detail', { status: 403 });
  });
  await assert.rejects(rejected.revokeUserSessions('synthetic-user-123'), (error: unknown) => {
    assert.ok(error instanceof ServiceUnavailableException);
    assert.doesNotMatch(error.message, /sensitive upstream detail/);
    return true;
  });
});

test('fails closed when service configuration is missing and maps duplicates safely', async () => {
  let called = false;
  const unconfigured = new KeycloakAdminClient({ ...configuration, clientSecret: null }, async () => {
    called = true;
    return new Response(null, { status: 200 });
  });
  await assert.rejects(
    unconfigured.createUser({ email: 'synthetic@example.test' }),
    ServiceUnavailableException,
  );
  assert.equal(called, false);

  const duplicate = new KeycloakAdminClient(configuration, async (input) => {
    if (String(input).endsWith('/protocol/openid-connect/token')) {
      return new Response(JSON.stringify({ access_token: 'synthetic-service-token-123', expires_in: 300 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('duplicate email', { status: 409 });
  });
  await assert.rejects(
    duplicate.createUser({ email: 'synthetic@example.test' }),
    ConflictException,
  );
});

test('provisions a public PKCE client idempotently and can disable it by client id', async () => {
  const requests: Array<{ url: string; init: RequestInit | undefined }> = [];
  let existing = false;
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.endsWith('/protocol/openid-connect/token')) {
      return new Response(JSON.stringify({ access_token: 'synthetic-service-access-token', expires_in: 300 }), { status: 200 });
    }
    if (url.includes('/clients?clientId=siper-web')) {
      return new Response(JSON.stringify(existing ? [{ id: 'keycloak-client-123', clientId: 'siper-web' }] : []), { status: 200 });
    }
    if (url.endsWith('/clients')) {
      existing = true;
      return new Response(null, { status: 201, headers: { location: `${url}/keycloak-client-123` } });
    }
    return new Response(null, { status: 204 });
  };
  const client = new KeycloakAdminClient(configuration, fetcher);
  const first = await client.ensureClient({
    clientId: 'siper-web',
    clientType: 'public_pkce',
    grantType: 'authorization_code',
    audience: 'siper-api',
    redirectUris: ['https://siper.example.test/callback'],
  });
  const second = await client.ensureClient({
    clientId: 'siper-web',
    clientType: 'public_pkce',
    grantType: 'authorization_code',
    audience: 'siper-api',
    redirectUris: ['https://siper.example.test/callback'],
  });
  const disabled = await client.setClientEnabledByClientId('siper-web', false);

  assert.deepEqual(first, { id: 'keycloak-client-123' });
  assert.deepEqual(second, { id: 'keycloak-client-123' });
  assert.equal(disabled, true);
  const createRequest = requests.find((request) => request.url.endsWith('/clients'));
  assert.ok(createRequest?.init?.body);
  const representation = JSON.parse(String(createRequest.init.body));
  assert.equal(representation.publicClient, true);
  assert.equal(representation.attributes['pkce.code.challenge.method'], 'S256');
  assert.equal(representation.protocolMappers[0].config['included.custom.audience'], 'siper-api');
  await assert.rejects(
    client.ensureClient({
      clientId: 'siper-service',
      clientType: 'confidential_service',
      grantType: 'client_credentials',
      audience: 'siper-api',
      redirectUris: [],
    }),
    ServiceUnavailableException,
  );
});

test('sends a confidential service secret only to Keycloak and never returns it', async () => {
  const requests: Array<{ url: string; init: RequestInit | undefined }> = [];
  const client = new KeycloakAdminClient(configuration, async (input, init) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.endsWith('/protocol/openid-connect/token')) return new Response(JSON.stringify({ access_token: 'synthetic-service-token-123', expires_in: 300 }), { status: 200 });
    if (url.includes('/clients?clientId=siper-service')) return new Response('[]', { status: 200 });
    if (url.endsWith('/clients')) return new Response(null, { status: 201, headers: { location: `${url}/keycloak-client-service` } });
    return new Response(null, { status: 204 });
  });
  const result = await client.ensureClient({
    clientId: 'siper-service',
    clientType: 'confidential_service',
    grantType: 'client_credentials',
    audience: 'siper-api',
    redirectUris: [],
    clientSecret: 'synthetic-service-secret-123',
  });
  assert.deepEqual(result, { id: 'keycloak-client-service' });
  const createRequest = requests.find((request) => request.url.endsWith('/clients'));
  assert.ok(createRequest?.init?.body);
  const representation = JSON.parse(String(createRequest.init.body));
  assert.equal(representation.publicClient, false);
  assert.equal(representation.serviceAccountsEnabled, true);
  assert.equal(representation.secret, 'synthetic-service-secret-123');
});
