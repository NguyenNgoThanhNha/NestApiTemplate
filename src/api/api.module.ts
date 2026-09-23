import { Module } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { securityConfig } from '../config/security.config';
import { ActivitiesController } from './controllers/v1/activities.controller';
import { ApiLogsController } from './controllers/v1/api-logs.controller';
import { AuthController } from './controllers/v1/auth.controller';
import { RolesController } from './controllers/v1/roles.controller';
import { UsersController } from './controllers/v1/users.controller';
import { HealthController } from './controllers/health.controller';
import { ProblemDetailsFilter } from './filters/problem-details.filter';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PermissionGuard } from './guards/permission.guard';
import { ApiLoggingMiddleware } from './middleware/api-logging.middleware';

/**
 * Tầng Api: controller mỏng (chỉ gọi CommandBus / QueryBus), guard xác thực + phân quyền toàn cục,
 * filter ProblemDetails, rate limit cho auth.
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [securityConfig.KEY],
      useFactory: (security: ConfigType<typeof securityConfig>) => [
        { name: 'auth', ttl: 60_000, limit: security.authPermitPerMinute },
      ],
    }),
  ],
  controllers: [
    AuthController,
    ActivitiesController,
    RolesController,
    UsersController,
    ApiLogsController,
    HealthController,
  ],
  providers: [
    ApiLoggingMiddleware,
    // Thứ tự: xác thực (JWT) trước, rồi phân quyền.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
  exports: [ApiLoggingMiddleware],
})
export class ApiModule {}
