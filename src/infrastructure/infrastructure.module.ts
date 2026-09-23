import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ICurrentUser, IPermissionService } from '../application/common/interfaces/current-user.interface';
import {
  IEmailSender,
  IFileStorage,
  IJwtTokenService,
  IPasswordHasher,
} from '../application/common/interfaces/services.interface';
import { IUnitOfWork } from '../application/common/interfaces/unit-of-work.interface';
import { LoggingEmailSender } from './email/logging-email-sender';
import { DatabaseHealthCheck } from './health/database-health.check';
import { ApiLogQueue } from './logging/api-log.queue';
import { ApiLogCleanup, ApiLogWriter } from './logging/api-log.writer';
import { LoggingHttpClient } from './logging/logging-http-client';
import { DataSeeder } from './seed/data-seeder';
import { DatabaseInitializer } from './seed/database-initializer';
import { CurrentUserService } from './security/current-user.service';
import { JwtTokenService } from './security/jwt-token.service';
import { PasswordHasher } from './security/password-hasher';
import { PermissionCache, PermissionCacheVersion, PermissionService } from './security/permission.service';
import { LocalFileStorage } from './storage/local-file-storage';
import { UnitOfWork } from './unit-of-work/unit-of-work';

/**
 * Tầng Infrastructure (≈ AddInfrastructure() .NET): cài đặt các interface của Application.
 * UnitOfWork là singleton — trạng thái transaction nằm trong CLS của request (RULES.md §9.1).
 */
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [
    // --- Data ---
    { provide: IUnitOfWork, useClass: UnitOfWork },
    // --- Security ---
    JwtTokenService,
    { provide: IJwtTokenService, useExisting: JwtTokenService },
    { provide: IPasswordHasher, useClass: PasswordHasher },
    PermissionCache,
    PermissionCacheVersion,
    { provide: IPermissionService, useClass: PermissionService },
    { provide: ICurrentUser, useClass: CurrentUserService },
    // --- External services ---
    { provide: IEmailSender, useClass: LoggingEmailSender },
    { provide: IFileStorage, useClass: LocalFileStorage },
    LoggingHttpClient,
    // --- API logging (chuẩn BE §9.2) ---
    ApiLogQueue,
    ApiLogWriter,
    ApiLogCleanup,
    // --- Seed / khởi tạo DB ---
    DataSeeder,
    DatabaseInitializer,
    DatabaseHealthCheck,
  ],
  exports: [
    IUnitOfWork,
    JwtTokenService,
    IJwtTokenService,
    IPasswordHasher,
    IPermissionService,
    ICurrentUser,
    IEmailSender,
    IFileStorage,
    LoggingHttpClient,
    ApiLogQueue,
    ApiLogWriter,
    ApiLogCleanup,
    DataSeeder,
    DatabaseInitializer,
    DatabaseHealthCheck,
  ],
})
export class InfrastructureModule {}
