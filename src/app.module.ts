import { Module } from '@nestjs/common';
import { ConfigModule, type ConfigType } from '@nestjs/config';
import type { Request } from 'express';
import type { IncomingMessage } from 'node:http';
import { ClsModule } from 'nestjs-cls';
import { LoggerModule } from 'nestjs-pino';
import { ApiModule } from './api/api.module';
import { traceIdOf } from './api/http/trace-id';
import { ApplicationModule } from './application/application.module';
import { ALL_CONFIGS, appConfig } from './config';
import { envString } from './config/env';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { PersistenceModule } from './persistence/persistence.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, load: ALL_CONFIGS, envFilePath: ['.env'] }),
    // Request context (≈ HttpContext / scoped DI): user, transaction, quyền đã tra. Id = traceId.
    ClsModule.forRoot({
      global: true,
      middleware: { mount: true, generateId: true, idGenerator: (req: Request) => traceIdOf(req) },
    }),
    // Log có cấu trúc (≈ Serilog): mỗi dòng log trong request có traceId (+ userId sau khi xác thực).
    LoggerModule.forRootAsync({
      inject: [appConfig.KEY],
      useFactory: (app: ConfigType<typeof appConfig>) => ({
        assignResponse: true,
        pinoHttp: {
          level: envString('LOG_LEVEL', app.isDevelopment ? 'debug' : 'info'),
          genReqId: (req: IncomingMessage) => traceIdOf(req as Request),
          customProps: (req: IncomingMessage) => ({ traceId: (req as Request).traceId }),
          autoLogging: { ignore: (req: IncomingMessage) => (req.url ?? '').startsWith('/health') },
          redact: ['req.headers.authorization', 'req.headers.cookie'],
          transport:
            app.isDevelopment && envString('LOG_PRETTY', 'true') !== 'false'
              ? { target: 'pino-pretty', options: { singleLine: true, translateTime: 'SYS:HH:MM:ss.l' } }
              : undefined,
        },
      }),
    }),
    PersistenceModule,
    InfrastructureModule,
    ApplicationModule,
    ApiModule,
  ],
})
export class AppModule {}
