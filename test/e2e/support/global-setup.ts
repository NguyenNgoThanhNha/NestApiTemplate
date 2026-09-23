import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { withDatabase } from '../../../src/persistence/connection-string';
import { MigrationRunner } from '../../../src/persistence/migrations/migration-runner';

const silent = { log: () => undefined, warn: (m: string) => console.warn(m) };

/**
 * Tạo database test riêng cho mỗi lần chạy (≈ Testcontainers / TEST_SQL_CONNECTION của .NET) rồi áp migration.
 * Kết nối gốc: TEST_DATABASE_URL, không có thì dùng DATABASE_URL trong .env (chỉ đổi tên database).
 */
export default async function globalSetup(): Promise<void> {
  const base = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!base) throw new Error('Đặt TEST_DATABASE_URL (hoặc DATABASE_URL trong .env) để chạy e2e test.');

  const database = `NestApiTemplateTest_${Date.now()}_${randomBytes(3).toString('hex')}`;
  const url = withDatabase(base, database);
  await new MigrationRunner(url, resolve(__dirname, '../../../prisma/migrations'), silent).deploy();

  Object.assign(process.env, {
    E2E_DATABASE_URL: url,
    DATABASE_URL: url,
    NODE_ENV: 'test',
    DATABASE_MIGRATE_ON_STARTUP: 'false',
    DATABASE_SEED_ON_STARTUP: 'true',
    DATABASE_SEED_DEMO_DATA: 'false',
    JWT_KEY: process.env.JWT_KEY || 'e2e-secret-key-0123456789abcdef0123456789',
    SEED_ADMIN_EMAIL: 'admin@e2e.local',
    SEED_ADMIN_PASSWORD: 'Admin@12345',
    SEED_ADMIN_FULL_NAME: 'E2E Admin',
    RATE_LIMIT_AUTH_PER_MINUTE: '1000',
    BACKGROUND_JOBS_ENABLED: 'true',
    API_LOGGING_ENABLED: 'true',
    SWAGGER_ENABLED: 'false',
    LOG_LEVEL: 'silent',
  });
}
