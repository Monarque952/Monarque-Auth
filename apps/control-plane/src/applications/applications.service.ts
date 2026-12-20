import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';

interface ApplicationRow {
  id: string;
  slug: string;
  display_name: string;
  environment: 'development' | 'staging' | 'production';
  status: 'pending_review' | 'approved' | 'active' | 'suspended' | 'retired';
  access_policy: 'invitation' | 'approval';
  created_at: Date;
  version: number;
}

interface ApplicationCursor {
  createdAt: string;
  id: string;
}

const APPLICATION_FIELDS = `id, slug, display_name, environment, status,
  access_policy, created_at, version`;

function encodeCursor(cursor: ApplicationCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

function decodeCursor(value: string | undefined): ApplicationCursor | null {
  if (value === undefined) return null;
  if (value.length > 512) throw new BadRequestException('Invalid cursor');
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (
      typeof parsed !== 'object' || parsed === null ||
      !('createdAt' in parsed) || typeof parsed.createdAt !== 'string' ||
      !('id' in parsed) || typeof parsed.id !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(parsed.createdAt) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(parsed.id)
    ) throw new BadRequestException('Invalid cursor');
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException('Invalid cursor');
  }
}

function present(row: ApplicationRow) {
  return {
    id: row.id,
    slug: row.slug,
    displayName: row.display_name,
    environment: row.environment,
    status: row.status,
    accessPolicy: row.access_policy,
    createdAt: row.created_at.toISOString(),
    version: row.version,
  };
}

@Injectable()
export class ApplicationsService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: DatabasePool) {}

  async list(limitValue?: string, cursorValue?: string) {
    const limit = limitValue === undefined ? 25 : Number(limitValue);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('Invalid limit');
    }
    let cursor: ApplicationCursor | null;
    try {
      cursor = decodeCursor(cursorValue);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException('Invalid cursor');
    }
    if (!this.pool) throw new ServiceUnavailableException();

    try {
      const result = cursor
        ? await this.pool.query<ApplicationRow>(
            `SELECT ${APPLICATION_FIELDS} FROM application_registration
             WHERE (created_at, id) < ($1::timestamptz, $2::uuid)
             ORDER BY created_at DESC, id DESC LIMIT $3`,
            [cursor.createdAt, cursor.id, limit + 1],
          )
        : await this.pool.query<ApplicationRow>(
            `SELECT ${APPLICATION_FIELDS} FROM application_registration
             ORDER BY created_at DESC, id DESC LIMIT $1`,
            [limit + 1],
          );
      const hasMore = result.rows.length > limit;
      const rows = result.rows.slice(0, limit);
      const last = rows.at(-1);
      return {
        items: rows.map(present),
        nextCursor: hasMore && last
          ? encodeCursor({ createdAt: last.created_at.toISOString(), id: last.id })
          : null,
      };
    } catch {
      throw new ServiceUnavailableException();
    }
  }

  async get(id: string) {
    if (!this.pool) throw new ServiceUnavailableException();
    try {
      const result = await this.pool.query<ApplicationRow>(
        `SELECT ${APPLICATION_FIELDS} FROM application_registration WHERE id = $1::uuid`,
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
