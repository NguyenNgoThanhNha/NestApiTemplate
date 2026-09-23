import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { envBool } from '../src/config/env';
import { DataSeeder } from '../src/infrastructure/seed/data-seeder';

/**
 * `npm run db:seed` — đồng bộ ConstActivity → Sys_Activity, role hệ thống, admin từ SEED_ADMIN_* (idempotent).
 * Thêm dữ liệu mẫu khi DATABASE_SEED_DEMO_DATA=true.
 */
async function main(): Promise<void> {
  process.env.BACKGROUND_JOBS_ENABLED = 'false';
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  try {
    await app.get(DataSeeder).seed(envBool('DATABASE_SEED_DEMO_DATA', false));
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
