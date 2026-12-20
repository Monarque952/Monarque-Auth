import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateEnvironment } from './environment.js';

test('environment defaults to loopback and a valid local port', () => {
  const environment = validateEnvironment({});

  assert.equal(environment.HOST, '127.0.0.1');
  assert.equal(environment.PORT, 3000);
  assert.equal(environment.NODE_ENV, 'development');
});

test('production startup fails when the database is not configured', () => {
  assert.throws(
    () => validateEnvironment({ NODE_ENV: 'production' }),
    /DATABASE_URL is required in production/,
  );
});

test('production startup requires a secure issuer and a control-plane audience', () => {
  assert.throws(
    () => validateEnvironment({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://user:pw@db.invalid/auth' }),
    /KEYCLOAK_ISSUER is required in production/,
  );
  assert.throws(
    () => validateEnvironment({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pw@db.invalid/auth',
      KEYCLOAK_ISSUER: 'http://identity.invalid/realms/auth',
      AUTH_CONTROL_AUDIENCE: 'auth-control-plane',
    }),
    /KEYCLOAK_ISSUER must use HTTPS in production/,
  );
  assert.throws(
    () => validateEnvironment({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pw@db.invalid/auth',
      KEYCLOAK_ISSUER: 'https://identity.invalid/realms/auth',
      AUTH_CONTROL_AUDIENCE: 'auth-control-plane',
    }),
    /Keycloak admin service credentials are required in production/,
  );
});

test('Keycloak admin service credentials must be provided as a pair', () => {
  assert.throws(
    () => validateEnvironment({ KEYCLOAK_ADMIN_CLIENT_ID: 'synthetic-admin' }),
    /Keycloak admin client ID and secret must be configured together/,
  );
});

test('invalid ports are rejected during configuration validation', () => {
  assert.throws(
    () => validateEnvironment({ PORT: '70000' }),
    /Too big: expected number to be <=65535/,
  );
});

test('database URLs must use a PostgreSQL scheme', () => {
  assert.throws(
    () => validateEnvironment({ DATABASE_URL: 'https://example.invalid/database' }),
    /DATABASE_URL must use the postgres or postgresql scheme/,
  );
});
