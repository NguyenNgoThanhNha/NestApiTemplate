import { registerAs } from '@nestjs/config';
import { envBool, envInt, envList, envString } from './env';

/** Log API request/response vào Sys_LogApi (chuẩn BE §9.2 — cùng các key với "ApiLogging" của .NET). */
export const apiLoggingConfig = registerAs('apiLogging', () => ({
  enabled: envBool('API_LOGGING_ENABLED', true),
  module: envString('API_LOGGING_MODULE', 'NestApiTemplate'),
  /** GET thành công mặc định không ghi (GET lỗi ≥ 400 luôn ghi). */
  logGetRequests: envBool('API_LOGGING_LOG_GET_REQUESTS', false),
  maxBodyLength: envInt('API_LOGGING_MAX_BODY_LENGTH', 32 * 1024),
  retentionDays: envInt('API_LOGGING_RETENTION_DAYS', 30),
  queueCapacity: envInt('API_LOGGING_QUEUE_CAPACITY', 10_000),
  excludedPaths: envList('API_LOGGING_EXCLUDED_PATHS', ['/health', '/swagger', '/api/v1/api-logs']),
  sensitiveFields: envList('API_LOGGING_SENSITIVE_FIELDS', [
    'password',
    'newPassword',
    'currentPassword',
    'accessToken',
    'refreshToken',
    'token',
  ]),
}));

export type ApiLoggingOptions = ReturnType<typeof apiLoggingConfig>;
