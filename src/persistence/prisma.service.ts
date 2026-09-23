import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { ConnectionPool } from 'mssql';
import { ClsService } from 'nestjs-cls';
import { databaseConfig } from '../config/database.config';
import { Clock } from '../domain/common/clock';
import { createAppPrismaClient, type AppPrismaClient } from './prisma.types';
import { CLS_USER, type AppClsStore } from './request-context';
import { SqlServerAdapterFactory } from './sqlserver-adapter';

/**
 * Giữ Prisma client (≈ DbContext) đã gắn audit + soft-delete extension.
 * Handler KHÔNG inject service này — luôn đi qua `IUnitOfWork` (RULES.md §3.1).
 *
 * Kết nối lười (ở query đầu tiên) để `DatabaseInitializer` kịp tạo DB + chạy migration trước.
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: AppPrismaClient;
  private readonly adapter: SqlServerAdapterFactory;

  constructor(
    @Inject(databaseConfig.KEY) config: ConfigType<typeof databaseConfig>,
    cls: ClsService<AppClsStore>,
    clock: Clock,
  ) {
    if (!config.url) throw new Error('DATABASE_URL chưa được cấu hình.');
    this.adapter = new SqlServerAdapterFactory(config.url);
    // Audit chỉ đọc định danh trong CLS (JwtAuthGuard gán) — không phụ thuộc gì dẫn tới DB (RULES.md §9.3).
    const sqlLogger = new Logger('PrismaQuery');
    this.client = createAppPrismaClient(
      this.adapter,
      () => {
        const user = cls.isActive() ? cls.get(CLS_USER) : undefined;
        return { userId: user?.id ?? null, userName: user?.name ?? null, now: clock.now() };
      },
      config.logQueries ? (e) => sqlLogger.debug({ durationMs: e.durationMs, params: e.params }, e.query) : undefined,
    );
  }

  /** Pool `mssql` dùng chung với Prisma — cho stored procedure / SQL trả nhiều result set. */
  async getPool(): Promise<ConnectionPool> {
    if (!this.adapter.pool) await this.client.$queryRawUnsafe('SELECT 1');
    if (!this.adapter.pool) throw new Error('Prisma chưa kết nối tới SQL Server.');
    return this.adapter.pool;
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
