import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';
import { decodePageCursor, encodePageCursor, parsePageLimit } from '../database/page-cursor.js';

interface OperationRow {
  id: string;
  status: 'pending' | 'running' | 'succeeded' | 'failed_retryable' | 'failed_terminal';
  safe_error_code: string | null;
  created_at: Date;
  updated_at: Date;
  correlation_id: string | null;
}

interface AuditRow {
  id: string;
  event_type: string;
  actor_identity_id: string | null;
  target_type: string;
  target_id: string | null;
  correlation_id: string;
  occurred_at: Date;
  safe_metadata: Record<string, unknown>;
}

function validDate(value: string | undefined, field: string): string | null {
  if (value === undefined) return null;
  if (value.length > 64 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(value)) {
    throw new BadRequestException(`Invalid ${field} timestamp`);
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(year, month - 1, day);
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) {
    throw new BadRequestException(`Invalid ${field} timestamp`);
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new BadRequestException(`Invalid ${field} timestamp`);
  return date.toISOString();
}

@Injectable()
export class OperationsService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: DatabasePool) {}

  async get(id: string) {
    if (!this.pool) throw new ServiceUnavailableException();
    try {
      const result = await this.pool.query<OperationRow>(
        `SELECT id, status, safe_error_code, created_at, updated_at, correlation_id
         FROM control_operation WHERE id = $1::uuid`,
        [id],
      );
      const row = result.rows[0];
      if (!row) throw new NotFoundException();
      return {
        operationId: row.id,
        status: row.status,
        safeErrorCode: row.safe_error_code,
        createdAt: row.created_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
        correlationId: row.correlation_id,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException();
    }
  }
}

@Injectable()
export class AuditService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: DatabasePool) {}

  async list(fromValue?: string, toValue?: string, limitValue?: string, cursorValue?: string) {
    const from = validDate(fromValue, 'from');
    const to = validDate(toValue, 'to');
    if (from && to && from > to) throw new BadRequestException('from must not be later than to');
    const limit = parsePageLimit(limitValue);
    const cursor = decodePageCursor(cursorValue);
    if (!this.pool) throw new ServiceUnavailableException();

    try {
      const result = cursor
        ? await this.pool.query<AuditRow>(
            `SELECT id, event_type, actor_identity_id, target_type, target_id,
                    correlation_id, occurred_at, safe_metadata
             FROM audit_event
             WHERE occurred_at >= COALESCE($1::timestamptz, '-infinity'::timestamptz)
               AND occurred_at <= COALESCE($2::timestamptz, 'infinity'::timestamptz)
               AND (occurred_at, id) < ($3::timestamptz, $4::uuid)
             ORDER BY occurred_at DESC, id DESC LIMIT $5`,
            [from, to, cursor.createdAt, cursor.id, limit + 1],
          )
        : await this.pool.query<AuditRow>(
            `SELECT id, event_type, actor_identity_id, target_type, target_id,
                    correlation_id, occurred_at, safe_metadata
             FROM audit_event
             WHERE occurred_at >= COALESCE($1::timestamptz, '-infinity'::timestamptz)
               AND occurred_at <= COALESCE($2::timestamptz, 'infinity'::timestamptz)
             ORDER BY occurred_at DESC, id DESC LIMIT $3`,
            [from, to, limit + 1],
          );
      const hasMore = result.rows.length > limit;
      const rows = result.rows.slice(0, limit);
      const last = rows.at(-1);
      return {
        items: rows.map((row) => ({
          id: row.id,
          eventType: row.event_type,
          actorId: row.actor_identity_id,
          targetType: row.target_type,
          targetId: row.target_id,
          occurredAt: row.occurred_at.toISOString(),
          correlationId: row.correlation_id,
          safeMetadata: row.safe_metadata,
        })),
        nextCursor: hasMore && last
          ? encodePageCursor({ createdAt: last.occurred_at.toISOString(), id: last.id })
          : null,
      };
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}
