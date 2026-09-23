import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ConnectionPool } from 'mssql';
import { getDatabaseName, withDatabase } from '../connection-string';
import { SqlServerAdapterFactory } from '../sqlserver-adapter';

export interface MigrationLogger {
  log(message: string): void;
  warn(message: string): void;
}

export interface MigrationResult {
  database: string;
  created: boolean;
  applied: string[];
}

const SAFE_DB_NAME = /^[A-Za-z0-9_]+$/;

/**
 * Áp các migration Prisma (`prisma/migrations/<timestamp>_<name>/migration.sql`) — tương đương
 * `prisma migrate deploy` và ghi vào bảng `_prisma_migrations` đúng định dạng của Prisma, nên hai cách
 * dùng thay thế nhau được.
 *
 * Vì sao cần: Prisma CLI (schema engine) chỉ kết nối SQL Server qua TCP + SQL login. Máy dev dùng
 * Windows Authentication / shared memory (như template .NET: `Trusted_Connection=True`) thì dùng runner này —
 * nó đi qua cùng driver adapter với ứng dụng (xem sqlserver-adapter.ts).
 *
 * Tạo database nếu chưa có (giống `Database.Migrate()` của EF Core).
 */
export class MigrationRunner {
  constructor(
    private readonly connectionString: string,
    private readonly migrationsDir = resolve(process.cwd(), 'prisma', 'migrations'),
    private readonly logger: MigrationLogger = console,
  ) {}

  async deploy(): Promise<MigrationResult> {
    const database = this.databaseName();
    const created = await this.ensureDatabase(database);
    const applied = await this.withPool(this.connectionString, (pool) => this.applyPending(pool));
    return { database, created, applied };
  }

  /** Xóa database (chỉ dùng cho test tích hợp). */
  async dropDatabase(): Promise<void> {
    const database = this.databaseName();
    await this.withPool(withDatabase(this.connectionString, 'master'), async (pool) => {
      await pool
        .request()
        .batch(
          `IF DB_ID(N'${database}') IS NOT NULL BEGIN ` +
            `ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}]; END`,
        );
    });
  }

  private databaseName(): string {
    const database = getDatabaseName(this.connectionString);
    if (!database || !SAFE_DB_NAME.test(database)) {
      throw new Error(`Connection string phải có Database hợp lệ (chữ, số, _): '${database ?? ''}'`);
    }
    return database;
  }

  private async ensureDatabase(database: string): Promise<boolean> {
    return this.withPool(withDatabase(this.connectionString, 'master'), async (pool) => {
      const exists = await pool
        .request()
        .input('name', database)
        .query<{ id: number | null }>('SELECT DB_ID(@name) AS id');
      if (exists.recordset[0]?.id != null) return false;
      await pool.request().batch(`CREATE DATABASE [${database}]`);
      this.logger.log(`Created database ${database}`);
      return true;
    });
  }

  private async applyPending(pool: ConnectionPool): Promise<string[]> {
    await pool.request().batch(
      `IF OBJECT_ID(N'[dbo].[_prisma_migrations]', N'U') IS NULL
CREATE TABLE [dbo].[_prisma_migrations] (
    [id]                  VARCHAR(36) NOT NULL PRIMARY KEY,
    [checksum]            VARCHAR(64) NOT NULL,
    [finished_at]         DATETIMEOFFSET NULL,
    [migration_name]      NVARCHAR(250) NOT NULL,
    [logs]                NVARCHAR(MAX) NULL,
    [rolled_back_at]      DATETIMEOFFSET NULL,
    [started_at]          DATETIMEOFFSET NOT NULL DEFAULT CURRENT_TIMESTAMP,
    [applied_steps_count] INT NOT NULL DEFAULT 0
);`,
    );

    const rows = (
      await pool
        .request()
        .query<{ migration_name: string; checksum: string; finished_at: Date | null; rolled_back_at: Date | null }>(
          'SELECT migration_name, checksum, finished_at, rolled_back_at FROM [dbo].[_prisma_migrations]',
        )
    ).recordset;

    const failed = rows.find((r) => r.finished_at === null && r.rolled_back_at === null);
    if (failed) {
      throw new Error(
        `Migration '${failed.migration_name}' đã chạy lỗi trước đó. Sửa DB rồi đánh dấu rolled_back_at / xóa dòng đó trong _prisma_migrations.`,
      );
    }
    const done = new Map(rows.filter((r) => r.finished_at !== null).map((r) => [r.migration_name, r.checksum]));

    const applied: string[] = [];
    for (const name of this.listMigrations()) {
      const script = readFileSync(join(this.migrationsDir, name, 'migration.sql'), 'utf8');
      const checksum = createHash('sha256').update(script).digest('hex');
      const previous = done.get(name);
      if (previous !== undefined) {
        if (previous !== checksum) this.logger.warn(`Migration ${name} đã bị sửa sau khi áp dụng (checksum khác).`);
        continue;
      }

      const id = randomUUID();
      await pool
        .request()
        .input('id', id)
        .input('checksum', checksum)
        .input('name', name)
        .query('INSERT INTO [dbo].[_prisma_migrations] (id, checksum, migration_name) VALUES (@id, @checksum, @name)');
      try {
        // Index có filter (IsDeleted = 0) yêu cầu QUOTED_IDENTIFIER / ANSI_NULLS = ON.
        await pool.request().batch('SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON; SET ANSI_PADDING ON;');
        await pool.request().batch(script);
      } catch (error) {
        const message = (error as Error).message;
        await pool
          .request()
          .input('id', id)
          .input('logs', message)
          .query('UPDATE [dbo].[_prisma_migrations] SET logs = @logs WHERE id = @id');
        throw new Error(`Migration ${name} thất bại: ${message}`);
      }
      await pool
        .request()
        .input('id', id)
        .query(
          'UPDATE [dbo].[_prisma_migrations] SET finished_at = SYSDATETIMEOFFSET(), applied_steps_count = 1 WHERE id = @id',
        );
      this.logger.log(`Applied migration ${name}`);
      applied.push(name);
    }
    return applied;
  }

  private listMigrations(): string[] {
    if (!existsSync(this.migrationsDir)) throw new Error(`Không tìm thấy thư mục migration: ${this.migrationsDir}`);
    return readdirSync(this.migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(this.migrationsDir, d.name, 'migration.sql')))
      .map((d) => d.name)
      .sort();
  }

  private async withPool<T>(connectionString: string, work: (pool: ConnectionPool) => Promise<T>): Promise<T> {
    const factory = new SqlServerAdapterFactory(connectionString);
    const adapter = await factory.connect();
    try {
      return await work(factory.pool!);
    } finally {
      await adapter.dispose();
    }
  }
}
