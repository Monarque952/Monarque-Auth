import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';
import { decodePageCursor, encodePageCursor, parsePageLimit } from '../database/page-cursor.js';

interface IdentityRow {
  id: string;
  status: 'provisioning' | 'email_pending' | 'active' | 'suspended' | 'deactivated';
  created_at: Date;
  updated_at: Date;
  version: number;
}

const IDENTITY_FIELDS = 'id, status, created_at, updated_at, version';

function present(row: IdentityRow) {
  return {
    id: row.id,
    status: row.status,
    displayName: null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    version: row.version,
  };
}

@Injectable()
export class IdentitiesService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: DatabasePool) {}

  async list(limitValue?: string, cursorValue?: string) {
    const limit = parsePageLimit(limitValue);
    const cursor = decodePageCursor(cursorValue);
    if (!this.pool) throw new ServiceUnavailableException();

    try {
      const result = cursor
        ? await this.pool.query<IdentityRow>(
            `SELECT ${IDENTITY_FIELDS} FROM monarque_identity
             WHERE (created_at, id) < ($1::timestamptz, $2::uuid)
             ORDER BY created_at DESC, id DESC LIMIT $3`,
            [cursor.createdAt, cursor.id, limit + 1],
          )
        : await this.pool.query<IdentityRow>(
            `SELECT ${IDENTITY_FIELDS} FROM monarque_identity
             ORDER BY created_at DESC, id DESC LIMIT $1`,
            [limit + 1],
          );
      const hasMore = result.rows.length > limit;
      const rows = result.rows.slice(0, limit);
      const last = rows.at(-1);
      return {
        items: rows.map(present),
        nextCursor: hasMore && last
          ? encodePageCursor({ createdAt: last.created_at.toISOString(), id: last.id })
          : null,
      };
    } catch {
      throw new ServiceUnavailableException();
    }
  }

  async get(id: string) {
    if (!this.pool) throw new ServiceUnavailableException();
    try {
      const result = await this.pool.query<IdentityRow>(
        `SELECT ${IDENTITY_FIELDS} FROM monarque_identity WHERE id = $1::uuid`,
        [id],
      );
      if (!result.rows[0]) throw new NotFoundException();
      return present(result.rows[0]);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException();
    }
  }
}
