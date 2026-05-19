import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/** Placeholder for `prisma generate` when `.env` is not present yet */
const databaseUrl =
  process.env.DATABASE_URL ??
  'sqlserver://localhost:1433;database=ApiTemplate;user=sa;password=placeholder;encrypt=true;trustServerCertificate=true';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: databaseUrl,
  },
});
