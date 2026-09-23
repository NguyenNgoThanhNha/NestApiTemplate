import { resolve } from 'node:path';
import { MigrationRunner } from '../../../src/persistence/migrations/migration-runner';

/** Xóa database test đã tạo ở global-setup (đặt KEEP_E2E_DB=true để giữ lại khi cần điều tra). */
export default async function globalTeardown(): Promise<void> {
  const url = process.env.E2E_DATABASE_URL;
  if (!url || process.env.KEEP_E2E_DB === 'true') return;
  await new MigrationRunner(url, resolve(__dirname, '../../../prisma/migrations')).dropDatabase();
}
