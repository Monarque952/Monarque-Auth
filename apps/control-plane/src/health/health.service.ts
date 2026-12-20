import { Inject, Injectable } from '@nestjs/common';
import { DATABASE_POOL, type DatabasePool } from '../database/database.module.js';

@Injectable()
export class HealthService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: DatabasePool) {}

  async isReady(): Promise<boolean> {
    if (!this.pool) {
      return false;
    }

    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
