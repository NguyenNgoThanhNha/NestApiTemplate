import 'dotenv/config';
import { MigrationRunner } from '../src/persistence/migrations/migration-runner';

/**
 * `npm run db:migrate:deploy` — tạo DB nếu chưa có và áp các migration trong prisma/migrations
 * (≈ `prisma migrate deploy`, nhưng đi qua driver của app nên chạy được với Windows Authentication).
 */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL chưa được cấu hình (.env hoặc biến môi trường).');
  const result = await new MigrationRunner(url).deploy();
  console.log(
    `${result.database}: ${result.created ? 'created, ' : ''}${result.applied.length} migration(s) applied` +
      (result.applied.length ? ` → ${result.applied.join(', ')}` : ' (up to date)'),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
