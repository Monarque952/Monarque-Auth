import { Module, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

export const DATABASE_POOL = Symbol('DATABASE_POOL');
export type DatabasePool = Pool | null;

class DatabasePoolLifecycle implements OnApplicationShutdown {
  constructor(private readonly pool: DatabasePool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool?.end();
  }
}

@Module({
  providers: [
    {
      provide: DATABASE_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService): DatabasePool => {
        const connectionString = config.get<string>('DATABASE_URL');
        if (!connectionString) {
          return null;
        }

        return new Pool({
          connectionString,
          max: 5,
          connectionTimeoutMillis: 1_000,
          idleTimeoutMillis: 10_000,
          application_name: 'monarque-auth-control-plane',
        });
      },
    },
    {
      provide: DatabasePoolLifecycle,
      inject: [DATABASE_POOL],
      useFactory: (pool: DatabasePool): DatabasePoolLifecycle =>
        new DatabasePoolLifecycle(pool),
    },
  ],
  exports: [DATABASE_POOL],
})
export class DatabaseModule {}
