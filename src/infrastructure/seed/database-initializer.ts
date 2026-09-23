import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { databaseConfig } from '../../config/database.config';
import { MigrationRunner } from '../../persistence/migrations/migration-runner';
import { DataSeeder } from './data-seeder';

/**
 * Khởi tạo DB lúc app start (≈ InitializeDatabaseAsync của Program.cs .NET):
 * DATABASE_MIGRATE_ON_STARTUP → tạo DB nếu chưa có + áp migration; DATABASE_SEED_ON_STARTUP → seed.
 * Production: tắt cả hai, chạy `npm run db:migrate:deploy` / `prisma migrate deploy` trong pipeline CD.
 */
@Injectable()
export class DatabaseInitializer {
  private readonly logger = new Logger(DatabaseInitializer.name);

  constructor(
    @Inject(databaseConfig.KEY) private readonly options: ConfigType<typeof databaseConfig>,
    private readonly seeder: DataSeeder,
  ) {}

  async initialize(): Promise<void> {
    if (this.options.migrateOnStartup) {
      const result = await new MigrationRunner(this.options.url, undefined, {
        log: (m) => this.logger.log(m),
        warn: (m) => this.logger.warn(m),
      }).deploy();
      this.logger.log(
        { database: result.database, applied: result.applied.length },
        result.applied.length > 0 ? 'Database migrated' : 'Database is up to date',
      );
    }
    if (this.options.seedOnStartup) await this.seeder.seed(this.options.seedDemoData);
  }
}
