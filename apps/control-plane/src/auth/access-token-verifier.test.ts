import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import {
  ServiceUnavailableException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTVerifyGetKey,
} from 'jose';
import { AccessTokenVerifier } from './access-token-verifier.js';
import { AccessTokenGuard, ScopeGuard } from './auth-guards.js';
import type { ActorStatusService } from './actor-status.service.js';

const issuer = 'https://auth.example.test/realms/monarque-dev';
const audience = 'auth-control-plane';
const subject = 'synthetic-pairwise-subject';

let verifier: AccessTokenVerifier;
let privateKey: CryptoKey;

before(async () => {
  const keyPair = await generateKeyPair('RS256', { modulusLength: 2048 });
  privateKey = keyPair.privateKey;
  const publicJwk = await exportJWK(keyPair.publicKey);
  const getKey = createLocalJWKSet({
    keys: [{ ...publicJwk, kid: 'auth-test-key', alg: 'RS256', use: 'sig' }],
  });
  verifier = new AccessTokenVerifier(issuer, audience, getKey as JWTVerifyGetKey);
});

async function makeToken(options: {
  tokenType?: string;
  tokenIssuer?: string;
  tokenAudience?: string;
  tokenSubject?: string;
  scopes?: string;
  issuedAt?: number;
  expiresAt?: number;
} = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    typ: options.tokenType ?? 'Bearer',
    scope: options.scopes ?? 'auth:control:read auth:control:write',
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'auth-test-key', typ: 'JWT' })
    .setIssuer(options.tokenIssuer ?? issuer)
    .setAudience(options.tokenAudience ?? audience)
    .setSubject(options.tokenSubject ?? subject)
    .setIssuedAt(options.issuedAt ?? now)
    .setExpirationTime(options.expiresAt ?? now + 300)
    .sign(privateKey);
}

function httpContext(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => Function,
    getClass: () => Function,
  } as unknown as ExecutionContext;
}

test('valid RS256 access token returns only stable protocol identity and scopes', async () => {
  const token = await makeToken({ scopes: 'auth:control:read  auth:control:read' });
  const principal = await verifier.verify(token);

  assert.deepEqual(principal, {
    issuer,
    subject,
    scopes: ['auth:control:read'],
  });
});

test('wrong issuer and wrong audience tokens are rejected', async () => {
  await assert.rejects(verifier.verify(await makeToken({ tokenIssuer: 'https://wrong.example.test' })));
  await assert.rejects(verifier.verify(await makeToken({ tokenAudience: 'another-api' })));
});

test('expired and ID tokens are rejected', async () => {
  const now = Math.floor(Date.now() / 1000);
  await assert.rejects(
    verifier.verify(await makeToken({ issuedAt: now - 600, expiresAt: now - 1 })),
  );
  await assert.rejects(verifier.verify(await makeToken({ tokenType: 'ID' })));
});

test('missing issuer or audience configuration fails closed', async () => {
  const unconfigured = new AccessTokenVerifier(null, audience, null);
  await assert.rejects(unconfigured.verify('synthetic-token'), /Authentication is not configured/);
});

test('JWKS network failure is reported as dependency unavailable, not token denial', async () => {
  const unavailable = new AccessTokenVerifier(issuer, audience, async () => {
    throw new TypeError('synthetic network failure');
  });

  await assert.rejects(
    unavailable.verify(await makeToken()),
    (error: unknown) => error instanceof ServiceUnavailableException,
  );
});

test('authorization guard checks token and active subject mapping', async () => {
  const token = await makeToken();
  const request = { headers: { authorization: `Bearer ${token}` } };
  const actorStatus = { isActive: async () => true } as unknown as ActorStatusService;
  const guard = new AccessTokenGuard(verifier, actorStatus);

  assert.equal(await guard.canActivate(httpContext(request)), true);
  assert.equal((request as { authPrincipal?: { subject: string } }).authPrincipal?.subject, subject);
});

test('authorization guard rejects missing credentials and inactive actors', async () => {
  const actorStatus = { isActive: async () => false } as unknown as ActorStatusService;
  const guard = new AccessTokenGuard(verifier, actorStatus);

  await assert.rejects(
    guard.canActivate(httpContext({ headers: {} })),
    (error: unknown) => error instanceof UnauthorizedException,
  );
  await assert.rejects(
    guard.canActivate(
      httpContext({ headers: { authorization: `Bearer ${await makeToken()}` } }),
    ),
    (error: unknown) => error instanceof UnauthorizedException,
  );
});

test('scope guard denies a missing required scope', () => {
  const principal = { issuer, subject, scopes: ['auth:control:read'] };
  const request = { authPrincipal: principal };
  const reflector = {
    getAllAndOverride: () => ['auth:control:critical'],
  } as unknown as Reflector;
  const guard = new ScopeGuard(reflector);

  assert.throws(() => guard.canActivate(httpContext(request)), { status: 403 });
});
