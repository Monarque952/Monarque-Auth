import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

const migration = {
  version: '001_control_plane_baseline',
  file: fileURLToPath(new URL('../../migrations/001_control_plane_baseline.sql', import.meta.url)),
};

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !/^postgres(?:ql)?:\/\//i.test(connectionString)) {
    throw new Error('DATABASE_URL must point to PostgreSQL');
  }
  const sql = await readFile(migration.file, 'utf8');
  const checksum = createHash('sha256').update(sql).digest('hex');
  const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 5_000 });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS control_plane_schema_migration (
        version text PRIMARY KEY,
        checksum char(64) NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    const existing = await client.query<{ checksum: string }>(
      'SELECT checksum FROM control_plane_schema_migration WHERE version = $1 FOR UPDATE',
      [migration.version],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].checksum !== checksum) {
        throw new Error('Applied migration checksum differs from source');
      }
      await client.query('COMMIT');
      process.stdout.write(`${migration.version} already applied\n`);
      return;
    }

    await client.query(sql);
    await client.query(
      'INSERT INTO control_plane_schema_migration (version, checksum) VALUES ($1, $2)',
      [migration.version, checksum],
    );
    await client.query('COMMIT');
    process.stdout.write(`${migration.version} applied\n`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(() => {
  process.stderr.write('Database migration failed; inspect the database and migration logs.\n');
  process.exitCode = 1;
});
