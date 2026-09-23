import { VersioningType } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { Logger } from 'nestjs-pino';
import { appConfig } from '../config/app.config';
import { createProblem, writeProblem } from './http/problem-details';
import { traceIdMiddleware } from './http/trace-id';
import { ApiLoggingMiddleware } from './middleware/api-logging.middleware';
import { createValidationPipe } from './pipes/validation.pipe';

/**
 * Pipeline HTTP — dùng chung cho main.ts và e2e test. Thứ tự giống Program.cs của .NET:
 * traceId → API logging (ngoài cùng, thấy cả response lỗi) → body parser → CORS → [Nest: CLS, pino-http,
 * JwtAuthGuard, PermissionGuard, ValidationPipe, handler, ProblemDetailsFilter].
 *
 * App phải được tạo với `{ bodyParser: false, rawBody: true }` để body parser đứng SAU middleware log API.
 */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);

  app.useLogger(app.get(Logger));
  app.use(traceIdMiddleware);
  const apiLogging = app.get(ApiLoggingMiddleware);
  app.use((req: Request, res: Response, next: NextFunction) => apiLogging.use(req, res, next));

  app.useBodyParser('json', { limit: '10mb' });
  app.useBodyParser('urlencoded', { extended: true, limit: '10mb' });
  app.use(bodyParserErrorHandler);

  app.enableCors({ origin: config.corsOrigins, credentials: true });
  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(createValidationPipe());
  app.enableShutdownHooks();

  if (config.swaggerEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('NestApiTemplate API')
        .setVersion('v1')
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Dán access token' })
        .build(),
    );
    SwaggerModule.setup('swagger', app, document, { swaggerOptions: { persistAuthorization: true } });
  }
  return app;
}

/** JSON sai cú pháp / body quá lớn → ProblemDetails 400 / 413 thay vì trang lỗi HTML của Express. */
function bodyParserErrorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  const status =
    (err as { status?: number; statusCode?: number }).status ?? (err as { statusCode?: number }).statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    const detail = status === 413 ? 'Dữ liệu gửi lên vượt quá giới hạn.' : 'Body không phải JSON hợp lệ.';
    writeProblem(res, createProblem(req, status, { detail }));
    return;
  }
  next(err);
}
