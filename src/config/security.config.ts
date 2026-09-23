import { registerAs } from '@nestjs/config';
import { envBool, envInt, envString } from './env';

/** Seed admin (≈ "Seed" .NET), rate limit auth, job nền. */
export const securityConfig = registerAs('security', () => ({
  seedAdminEmail: envString('SEED_ADMIN_EMAIL'),
  seedAdminPassword: envString('SEED_ADMIN_PASSWORD'),
  seedAdminFullName: envString('SEED_ADMIN_FULL_NAME', 'Administrator'),
  /** Số request / phút / IP cho `api/v1/auth/*` (≈ RateLimiting:AuthPermitPerMinute). */
  authPermitPerMinute: envInt('RATE_LIMIT_AUTH_PER_MINUTE', 20),
  backgroundJobsEnabled: envBool('BACKGROUND_JOBS_ENABLED', true),
  permissionCacheMinutes: envInt('PERMISSION_CACHE_MINUTES', 10),
}));
