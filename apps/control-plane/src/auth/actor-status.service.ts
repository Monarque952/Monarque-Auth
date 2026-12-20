import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';

@Injectable()
export class ActorStatusService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: DatabasePool) {}

  async isActive(issuer: string, subject: string): Promise<boolean> {
    if (!this.pool) {
      throw new ServiceUnavailableException('Actor status is unavailable');
    }

    try {
      const result = await this.pool.query(
        `SELECT 1
         FROM external_subject AS subject_link
         JOIN monarque_identity AS identity
           ON identity.id = subject_link.monarque_identity_id
         WHERE subject_link.issuer = $1
           AND subject_link.subject = $2
           AND subject_link.status = 'active'
           AND identity.status = 'active'
         LIMIT 1`,
        [issuer, subject],
      );
      return result.rowCount === 1;
    } catch {
      throw new ServiceUnavailableException('Actor status is unavailable');
    }
  }
}
