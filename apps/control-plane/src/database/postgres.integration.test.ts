import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { ApplicationsService } from '../applications/applications.service.js';
import { IdentitiesService } from '../identities/identities.service.js';

const connectionString = process.env.DATABASE_URL;

test('PostgreSQL serves protected resource read queries against the migrated schema', {
  skip: !connectionString,
}, async () => {
  if (!connectionString) return;
  const pool = new Pool({ connectionString, max: 1 });
  const identityId = randomUUID();
  const applicationId = randomUUID();
  const now = new Date();

  try {
    await pool.query(
      `INSERT INTO monarque_identity (id, status, created_at, updated_at)
       VALUES ($1, 'active', $2, $2)`,
      [identityId, now],
    );
    await pool.query(
      `INSERT INTO application_registration
       (id, slug, display_name, environment, status, access_policy, created_by, created_at, updated_at)
       VALUES ($1, 'siper-ci', 'Synthetic SIPER', 'development', 'pending_review', 'invitation', $2, $3, $3)`,
      [applicationId, identityId, now],
    );

    const identities = new IdentitiesService(pool);
    const applications = new ApplicationsService(pool);
    assert.equal((await identities.get(identityId)).id, identityId);
    assert.equal((await identities.list('100')).items.some((item) => item.id === identityId), true);
    assert.equal((await applications.get(applicationId)).slug, 'siper-ci');
    assert.equal((await applications.list('100')).items.some((item) => item.id === applicationId), true);
  } finally {
    await pool.query('DELETE FROM application_registration WHERE id = $1', [applicationId]);
    await pool.query('DELETE FROM monarque_identity WHERE id = $1', [identityId]);
    await pool.end();
  }
});
