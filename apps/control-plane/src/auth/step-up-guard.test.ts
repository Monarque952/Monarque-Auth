import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from './access-token-verifier.js';
import { StepUpGuard, type StepUpPolicy } from './auth-guards.js';

const policy: StepUpPolicy = {
  acr: 'siper-phishing-resistant',
  maxAgeSeconds: 300,
};

function context(principal?: AuthenticatedPrincipal): ExecutionContext {
  const request = principal ? { authPrincipal: principal } : {};
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => Function,
    getClass: () => Function,
  } as unknown as ExecutionContext;
}

function guard(required: StepUpPolicy | null = policy) {
  const reflector = {
    getAllAndOverride: () => required ?? undefined,
  } as unknown as Reflector;
  return new StepUpGuard(reflector);
}

function freshPrincipal(overrides: Partial<AuthenticatedPrincipal> = {}): AuthenticatedPrincipal {
  return {
    issuer: 'https://auth.example.test/realms/monarque-dev',
    subject: 'synthetic-admin-subject',
    scopes: ['auth:control:critical'],
    acr: 'siper-phishing-resistant',
    authTime: Math.floor(Date.now() / 1000),
    ...overrides,
  };
}

test('allows the required ACR with an authentication time within five minutes', () => {
  assert.equal(guard().canActivate(context(freshPrincipal())), true);
});

test('denies missing identity, wrong ACR, absent or stale auth_time', () => {
  const missingAuthTime = freshPrincipal();
  delete missingAuthTime.authTime;
  assert.throws(() => guard().canActivate(context()), UnauthorizedException);
  assert.throws(
    () => guard().canActivate(context(freshPrincipal({ acr: '1' }))),
    ForbiddenException,
  );
  assert.throws(
    () => guard().canActivate(context(missingAuthTime)),
    ForbiddenException,
  );
  assert.throws(
    () => guard().canActivate(context(freshPrincipal({ authTime: Math.floor(Date.now() / 1000) - 301 }))),
    ForbiddenException,
  );
});

test('denies future and non-integer auth_time values and ignores routes without step-up metadata', () => {
  const now = Math.floor(Date.now() / 1000);
  assert.throws(
    () => guard().canActivate(context(freshPrincipal({ authTime: now + 6 }))),
    ForbiddenException,
  );
  assert.throws(
    () => guard().canActivate(context(freshPrincipal({ authTime: now + 0.5 }))),
    ForbiddenException,
  );
  assert.equal(guard(null).canActivate(context()), true);
});
