import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from './create-app.js';
import { AccessTokenVerifier } from './auth/access-token-verifier.js';
import { ActorStatusService } from './auth/actor-status.service.js';
import { ApplicationsService } from './applications/applications.service.js';
import { IdentitiesService } from './identities/identities.service.js';
import { OperationsService, AuditService } from './operations/operations.service.js';

const identityId = '11111111-1111-4111-8111-111111111111';
const applicationId = '22222222-2222-4222-8222-222222222222';
const clientId = '33333333-3333-4333-8333-333333333333';
const operationId = '44444444-4444-4444-8444-444444444444';
const principal = {
  issuer: 'https://auth.example.test/realms/monarque-ci',
  subject: 'synthetic-control-actor',
  scopes: ['auth:control:read', 'auth:control:write', 'auth:control:critical'],
  authTime: Math.floor(Date.now() / 1000),
  acr: 'siper-phishing-resistant',
} as const;

let app: NestFastifyApplication;

before(async () => {
  delete process.env.DATABASE_URL;
  delete process.env.KEYCLOAK_ISSUER;
  delete process.env.AUTH_CONTROL_AUDIENCE;
  app = await createApp();
  await app.init();

  const verifier = app.get(AccessTokenVerifier);
  verifier.verify = async () => principal;
  app.get(ActorStatusService).isActive = async () => true;

  const accepted: any = { operationId, status: 'accepted', acceptedAt: new Date().toISOString(), correlationId: 'synthetic-correlation' };
  const application: any = { id: applicationId, slug: 'siper', displayName: 'SIPER', environment: 'development', status: 'approved', accessPolicy: 'invitation', createdAt: new Date().toISOString(), version: 1 };
  const client: any = { id: clientId, applicationId, clientId: 'siper-web', clientType: 'public_pkce', grantType: 'authorization_code', audience: 'siper-api', redirectUris: ['https://siper.example.test/callback'], allowedScopes: ['openid', 'siper:access'], status: 'approved', revision: 1, etag: 'W/"1"' };
  const identity: any = { id: identityId, status: 'active', displayName: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), version: 1 };
  const applications = app.get(ApplicationsService);
  applications.list = async () => ({ items: [application], nextCursor: null });
  applications.get = async () => application;
  applications.listClients = async () => ({ items: [client], nextCursor: null });
  applications.getClient = async () => client;
  applications.listAccessGrants = async () => ({ items: [], nextCursor: null });
  applications.register = async () => application;
  applications.registerClient = async () => client;
  applications.transition = async (_id, _action, _body, _principal, idempotencyKey) => {
    if (!idempotencyKey) throw new BadRequestException('A valid Idempotency-Key header is required');
    return application;
  };
  applications.grantAccess = async () => accepted;
  applications.revokeAccess = async () => accepted;
  applications.reviseClient = async () => accepted;
  applications.transitionClient = async (_id, action) => action === 'approve' ? client : accepted;
  const identities = app.get(IdentitiesService);
  identities.list = async () => ({ items: [identity], nextCursor: null });
  identities.get = async () => identity;
  identities.provision = async () => accepted;
  identities.transition = async () => accepted;
  app.get(OperationsService).get = async () => ({ operationId, status: 'succeeded', safeErrorCode: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), correlationId: 'synthetic-correlation' });
  app.get(AuditService).list = async () => ({ items: [], nextCursor: null });
});

after(async () => {
  await app.close();
});

test('all protected Full API operations resolve through HTTP without the frontend', async () => {
  const headers = { authorization: 'Bearer synthetic-access-token', 'idempotency-key': 'synthetic-idempotency-key-0001', 'x-correlation-id': 'synthetic-correlation', 'if-match': 'W/"1"' };
  const requests: Array<{ method: string; url: string; body?: Record<string, unknown>; expected: number }> = [
    { method: 'GET', url: '/control/api/v1/identities', expected: 200 },
    { method: 'POST', url: '/control/api/v1/identities', body: { email: 'synthetic@example.test', reason: 'Synthetic HTTP contract request' }, expected: 202 },
    { method: 'GET', url: `/control/api/v1/identities/${identityId}`, expected: 200 },
    { method: 'POST', url: `/control/api/v1/identities/${identityId}/suspend`, body: { reason: 'Synthetic HTTP contract request' }, expected: 202 },
    { method: 'POST', url: `/control/api/v1/identities/${identityId}/restore`, body: { reason: 'Synthetic HTTP contract request' }, expected: 202 },
    { method: 'POST', url: `/control/api/v1/identities/${identityId}/revoke-sessions`, body: { reason: 'Synthetic HTTP contract request' }, expected: 202 },
    { method: 'GET', url: '/control/api/v1/applications', expected: 200 },
    { method: 'POST', url: '/control/api/v1/applications', body: { slug: 'siper', displayName: 'SIPER', environment: 'development', accessPolicy: 'invitation', reason: 'Synthetic HTTP contract request' }, expected: 201 },
    { method: 'GET', url: `/control/api/v1/applications/${applicationId}`, expected: 200 },
    { method: 'POST', url: `/control/api/v1/applications/${applicationId}/approve`, body: { reason: 'Synthetic HTTP contract request' }, expected: 200 },
    { method: 'POST', url: `/control/api/v1/applications/${applicationId}/activate`, body: { reason: 'Synthetic HTTP contract request' }, expected: 200 },
    { method: 'POST', url: `/control/api/v1/applications/${applicationId}/suspend`, body: { reason: 'Synthetic HTTP contract request' }, expected: 200 },
    { method: 'GET', url: `/control/api/v1/applications/${applicationId}/clients`, expected: 200 },
    { method: 'POST', url: `/control/api/v1/applications/${applicationId}/clients`, body: {}, expected: 201 },
    { method: 'GET', url: `/control/api/v1/clients/${clientId}`, expected: 200 },
    { method: 'PATCH', url: `/control/api/v1/clients/${clientId}`, body: { audience: 'siper-api', reason: 'Synthetic HTTP contract request' }, expected: 202 },
    { method: 'POST', url: `/control/api/v1/clients/${clientId}/activate`, body: { reason: 'Synthetic HTTP contract request' }, expected: 202 },
    { method: 'POST', url: `/control/api/v1/clients/${clientId}/approve`, body: { reason: 'Synthetic HTTP contract request' }, expected: 200 },
    { method: 'POST', url: `/control/api/v1/clients/${clientId}/suspend`, body: { reason: 'Synthetic HTTP contract request' }, expected: 202 },
    { method: 'GET', url: `/control/api/v1/applications/${applicationId}/access-grants`, expected: 200 },
    { method: 'PUT', url: `/control/api/v1/applications/${applicationId}/access-grants/${identityId}`, body: {}, expected: 202 },
    { method: 'POST', url: `/control/api/v1/applications/${applicationId}/access-grants/${identityId}/revoke`, body: {}, expected: 202 },
    { method: 'GET', url: `/control/api/v1/operations/${operationId}`, expected: 200 },
    { method: 'GET', url: '/control/api/v1/audit/events', expected: 200 },
  ];
  for (const request of requests) {
    const injectOptions: any = { method: request.method as 'GET' | 'POST' | 'PUT' | 'PATCH', url: request.url, headers };
    if (request.body !== undefined) injectOptions.payload = request.body;
    const response = await app.inject(injectOptions);
    assert.equal(response.statusCode, request.expected, `${request.method} ${request.url}: ${response.body}`);
  }
  assert.equal(requests.length, 24);
});

test('critical HTTP operations reject missing step-up and missing idempotency', async () => {
  const verifier = app.get(AccessTokenVerifier);
  verifier.verify = async () => ({ ...principal, acr: 'password' });
  const response = await app.inject({
    method: 'POST',
    url: `/control/api/v1/applications/${applicationId}/approve`,
    headers: { authorization: 'Bearer synthetic-access-token', 'idempotency-key': 'synthetic-idempotency-key-0002' },
    payload: { reason: 'Synthetic negative request' },
  });
  assert.equal(response.statusCode, 403);
  verifier.verify = async () => principal;
  const missingIdempotency = await app.inject({
    method: 'POST',
    url: `/control/api/v1/applications/${applicationId}/approve`,
    headers: { authorization: 'Bearer synthetic-access-token' },
    payload: { reason: 'Synthetic negative request' },
  });
  assert.equal(missingIdempotency.statusCode, 400);
});
