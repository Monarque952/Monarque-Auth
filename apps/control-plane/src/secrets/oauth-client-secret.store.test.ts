import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { OAuthClientSecretStore } from './oauth-client-secret.store.js';

test('reads only process-injected OAuth secrets and never invents a missing value', () => {
  const store = new OAuthClientSecretStore(new ConfigService({
    OAUTH_CLIENT_SECRETS_JSON: JSON.stringify({ 'env://oauth-client/siper-service': 'synthetic-client-secret-123' }),
  }));
  assert.equal(store.get('env://oauth-client/siper-service'), 'synthetic-client-secret-123');
  assert.equal(store.get('env://oauth-client/unknown'), null);
  assert.equal(store.get(null), null);
});

test('fails closed on malformed or weak secret-store values', () => {
  assert.throws(
    () => new OAuthClientSecretStore(new ConfigService({ OAUTH_CLIENT_SECRETS_JSON: '{invalid' })),
    ServiceUnavailableException,
  );
  assert.throws(
    () => new OAuthClientSecretStore(new ConfigService({ OAUTH_CLIENT_SECRETS_JSON: JSON.stringify({ 'env://oauth-client/x': 'short' }) })),
    ServiceUnavailableException,
  );
});
