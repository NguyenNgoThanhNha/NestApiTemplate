import { registerAs } from '@nestjs/config';
import { envBool, envString, isDevelopment } from './env';

/** ≈ "ConnectionStrings:Default" + section "Database" của .NET. */
export const databaseConfig = registerAs('database', () => ({
  /** `sqlserver://...` (tedious) hoặc chuỗi ODBC `Driver=...;Trusted_Connection=yes` (Windows auth) — xem connection-string.ts. */
  url: envString('DATABASE_URL'),
  /** Tự áp migration khi khởi động (mặc định bật ở development, TẮT ở production — chạy trong pipeline CD). */
  migrateOnStartup: envBool('DATABASE_MIGRATE_ON_STARTUP', isDevelopment()),
  /** Seed activity / role / admin khi khởi động. */
  seedOnStartup: envBool('DATABASE_SEED_ON_STARTUP', isDevelopment()),
  /** Seed thêm dữ liệu nghiệp vụ mẫu. */
  seedDemoData: envBool('DATABASE_SEED_DEMO_DATA', isDevelopment()),
  /** Log mọi câu SQL Prisma sinh ra (level debug) — dùng khi soát N+1 (RULES.md §3.5). */
  logQueries: envBool('LOG_PRISMA_QUERIES', false),
}));
