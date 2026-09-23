import { registerAs } from '@nestjs/config';
import { envInt, envList, envString, isDevelopment } from './env';

/** Cấu hình chung (≈ section "App" + "Cors" của appsettings .NET). */
export const appConfig = registerAs('app', () => ({
  environment: envString('NODE_ENV', 'development'),
  isDevelopment: isDevelopment(),
  port: envInt('PORT', 3000),
  /** URL frontend — dựng link trong email (reset mật khẩu...). */
  frontendBaseUrl: envString('APP_FRONTEND_BASE_URL', 'http://localhost:5173'),
  corsOrigins: envList('CORS_ORIGINS', ['http://localhost:5173']),
  swaggerEnabled: envString('SWAGGER_ENABLED', 'true') !== 'false',
}));
