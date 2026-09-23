import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Cấu hình Prisma CLI (generate / migrate dev / migrate deploy / studio).
 *
 * Prisma CLI (schema engine) chỉ kết nối SQL Server qua TCP bằng chuỗi `sqlserver://...`. Nếu DATABASE_URL là
 * chuỗi ODBC (Windows Authentication — xem README "Kết nối database"), đặt thêm PRISMA_MIGRATE_URL (TCP + SQL login)
 * cho `prisma migrate dev`; còn áp migration thì dùng `npm run db:migrate:deploy` (chạy qua driver của app).
 * `prisma generate` không cần kết nối DB.
 */
const url = [process.env.PRISMA_MIGRATE_URL, process.env.DATABASE_URL].find((u) => u?.startsWith('sqlserver://'));

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: url ?? 'sqlserver://localhost:1433;database=NestApiTemplateDb;user=sa;password=placeholder;trustServerCertificate=true',
    shadowDatabaseUrl: process.env.PRISMA_SHADOW_DATABASE_URL,
  },
});
