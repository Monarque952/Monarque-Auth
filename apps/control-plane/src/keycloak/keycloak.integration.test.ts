import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KeycloakAdminClient } from './keycloak-admin.client.js';

const issuer = process.env.KEYCLOAK_TEST_ISSUER;
const clientId = process.env.KEYCLOAK_TEST_CLIENT_ID;
const clientSecret = process.env.KEYCLOAK_TEST_CLIENT_SECRET;

test('Keycloak Admin REST adapter performs the synthetic identity lifecycle', {
  skip: !issuer || !clientId || !clientSecret,
}, async () => {
  if (!issuer || !clientId || !clientSecret) return;
  const endpoints = parseIssuer(issuer);
  const client = new KeycloakAdminClient({ issuer, clientId, clientSecret });
  const email = `synthetic-${Date.now()}@example.test`;
  let userId: string | undefined;

  try {
    const created = await client.createUser({ email });
    userId = created.id;
    assert.match(userId, /^[A-Za-z0-9_-]{1,128}$/);

    await client.setUserEnabled(userId, false);
    assert.equal((await adminJson<{ enabled: boolean }>(endpoints, clientId, clientSecret, `users/${encodeURIComponent(userId)}`)).enabled, false);

    await client.setUserEnabled(userId, true);
    assert.equal((await adminJson<{ enabled: boolean }>(endpoints, clientId, clientSecret, `users/${encodeURIComponent(userId)}`)).enabled, true);

    await client.setRealmRole(userId, 'siper:access', true);
    const grantedRoles = await adminJson<Array<{ name?: unknown }>>(
      endpoints,
      clientId,
      clientSecret,
      `users/${encodeURIComponent(userId)}/role-mappings/realm`,
    );
    assert.equal(grantedRoles.some((role) => role.name === 'siper:access'), true);

    await client.setRealmRole(userId, 'siper:access', false);
    const remainingRoles = await adminJson<Array<{ name?: unknown }>>(
      endpoints,
      clientId,
      clientSecret,
      `users/${encodeURIComponent(userId)}/role-mappings/realm`,
    );
    assert.equal(remainingRoles.some((role) => role.name === 'siper:access'), false);

    await client.revokeUserSessions(userId);
  } finally {
    if (userId) {
      await adminRequest(endpoints, clientId, clientSecret, `users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
    }
  }
});

test('Keycloak Admin REST adapter provisions and updates synthetic OAuth clients', {
  skip: !issuer || !clientId || !clientSecret,
}, async () => {
  if (!issuer || !clientId || !clientSecret) return;
  const endpoints = parseIssuer(issuer);
  const client = new KeycloakAdminClient({ issuer, clientId, clientSecret });
  const publicClientId = `synthetic-web-${Date.now()}`;
  const serviceClientId = `synthetic-service-${Date.now()}`;
  const createdIds: string[] = [];
  try {
    const publicClient = await client.ensureClient({
      clientId: publicClientId,
      clientType: 'public_pkce',
      grantType: 'authorization_code',
      audience: 'siper-api',
      redirectUris: ['https://siper.example.test/callback'],
    });
    createdIds.push(publicClient.id);
    const updatedPublic = await client.ensureClient({
      clientId: publicClientId,
      clientType: 'public_pkce',
      grantType: 'authorization_code',
      audience: 'siper-api',
      redirectUris: ['https://siper.example.test/callback'],
    });
    assert.equal(updatedPublic.id, publicClient.id);
    await client.setClientEnabled(publicClient.id, false);
    await client.setClientEnabled(publicClient.id, true);

    const serviceClient = await client.ensureClient({
      clientId: serviceClientId,
      clientType: 'confidential_service',
      grantType: 'client_credentials',
      audience: 'siper-api',
      redirectUris: [],
      clientSecret: 'synthetic-service-secret-123',
    });
    createdIds.push(serviceClient.id);
    assert.match(serviceClient.id, /^[A-Za-z0-9_-]{1,128}$/);
  } finally {
    for (const id of createdIds) {
      await adminRequest(endpoints, clientId, clientSecret, `clients/${encodeURIComponent(id)}`, { method: 'DELETE' });
    }
  }
});

function parseIssuer(value: string) {
  const url = new URL(value);
  const match = /^\/realms\/([^/]+)\/?$/.exec(url.pathname);
  if (!match || url.username || url.password || url.search || url.hash) throw new Error('Invalid synthetic Keycloak issuer');
  const realm = decodeURIComponent(match[1]!);
  const root = `${url.origin}${url.pathname.slice(0, url.pathname.lastIndexOf('/realms/'))}`;
  return {
    tokenUrl: `${url.origin}${url.pathname}/protocol/openid-connect/token`,
    adminRealmUrl: `${root}/admin/realms/${encodeURIComponent(realm)}`,
  };
}

async function serviceToken(endpoints: ReturnType<typeof parseIssuer>, id: string, secret: string) {
  const response = await fetch(endpoints.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
  });
  assert.equal(response.status, 200);
  const body = await response.json() as { access_token?: unknown };
  if (typeof body.access_token !== 'string') throw new Error('Synthetic Keycloak service token was invalid');
  return body.access_token;
}

async function adminRequest(
  endpoints: ReturnType<typeof parseIssuer>,
  id: string,
  secret: string,
  path: string,
  init: RequestInit = {},
) {
  const token = await serviceToken(endpoints, id, secret);
  const response = await fetch(`${endpoints.adminRealmUrl}/${path}`, {
    ...init,
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${token}`,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (!response.ok && response.status !== 204) throw new Error(`Synthetic Keycloak Admin REST returned ${response.status}`);
  return response;
}

async function adminJson<T>(
  endpoints: ReturnType<typeof parseIssuer>,
  id: string,
  secret: string,
  path: string,
): Promise<T> {
  const response = await adminRequest(endpoints, id, secret, path);
  return await response.json() as T;
}
