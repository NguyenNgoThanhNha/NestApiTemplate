import { NestFactory } from '@nestjs/core';
import type { ConfigType } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { configureApp } from './api/configure-app';
import { AppModule } from './app.module';
import { appConfig } from './config/app.config';
import { DatabaseInitializer } from './infrastructure/seed/database-initializer';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    bodyParser: false, // configureApp tự đăng ký SAU middleware log API
    rawBody: true,
  });
  configureApp(app);

  // Development: tạo DB + migrate + seed (≈ InitializeDatabaseAsync). Production: tắt, chạy migration trong CD.
  await app.get(DatabaseInitializer).initialize();

  const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  await app.listen(config.port);
  app
    .get(Logger)
    .log(
      `API http://localhost:${config.port} | Swagger http://localhost:${config.port}/swagger | env=${config.environment}`,
      'Bootstrap',
    );
}

void bootstrap();
