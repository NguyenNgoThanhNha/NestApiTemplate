import { Inject, Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { apiLoggingConfig } from '../../config/api-logging.config';
import { Clock } from '../../domain/common/clock';
import { ApiLogQueue } from '../../infrastructure/logging/api-log.queue';
import { ApiLogSanitizer } from '../../infrastructure/logging/api-log.sanitizer';
import { traceIdOf } from '../http/trace-id';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const truncate = (value: string | undefined | null, max: number) =>
  value === undefined || value === null ? null : value.length <= max ? value : value.slice(0, max);

/**
 * Ghi request/response API vào Sys_LogApi để debug (chuẩn BE §9.2) — bản Nest của ApiLoggingMiddleware .NET:
 * không chặn request (đẩy vào hàng đợi, writer nền ghi theo lô), che field nhạy cảm, cắt body, có
 * TraceId / DurationMs / Ip; lỗi của phần log chỉ cảnh báo, không làm hỏng API.
 *
 * Đăng ký ở ĐẦU pipeline (configureApp) — bọc ngoài body parser, guard, filter nên thấy cả response lỗi
 * (ProblemDetails 4xx/5xx). UserId đọc SAU khi response xong nên vẫn biết ai gọi.
 */
@Injectable()
export class ApiLoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger(ApiLoggingMiddleware.name);

  constructor(
    private readonly queue: ApiLogQueue,
    private readonly clock: Clock,
    @Inject(apiLoggingConfig.KEY) private readonly options: ConfigType<typeof apiLoggingConfig>,
  ) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const opts = this.options;
    const path = (req.originalUrl ?? req.url).split('?')[0].toLowerCase();
    if (!opts.enabled || opts.excludedPaths.some((p) => path.startsWith(p.toLowerCase()))) {
      next();
      return;
    }

    const startedAt = process.hrtime.bigint();
    const traceId = traceIdOf(req);
    const capture = this.captureResponse(res, opts.maxBodyLength * 4 + 16);

    res.on('finish', () => {
      try {
        const method = req.method.toUpperCase();
        if (READ_METHODS.has(method) && !opts.logGetRequests && res.statusCode < 400) return;

        const responseType = String(res.getHeader('content-type') ?? '');
        const accepted = this.queue.enqueue({
          module: opts.module,
          traceId,
          ip: truncate(req.ip ?? req.socket.remoteAddress, 50),
          userId: req.user?.id ?? null,
          userName: truncate(req.user?.email, 256),
          method: truncate(method, 10)!,
          url: truncate(req.originalUrl ?? req.url, 1000)!,
          statusCode: res.statusCode,
          durationMs: Number((process.hrtime.bigint() - startedAt) / 1_000_000n),
          request: ApiLogSanitizer.sanitize(this.readRequestBody(req), req.headers['content-type'], opts),
          response: ApiLogSanitizer.sanitize(capture.read(responseType), responseType, opts),
          userAgent: truncate(req.headers['user-agent'], 500),
          createdDate: this.clock.now(),
        });
        if (!accepted) this.logger.warn({ traceId }, 'API log queue full — dropped oldest entry');
      } catch (error) {
        this.logger.warn({ err: error, traceId }, 'Failed to build API log entry');
      }
    });

    next();
  }

  private readRequestBody(req: Request): string | null {
    const contentType = req.headers['content-type']?.toLowerCase() ?? '';
    if (contentType.includes('multipart/')) return '[multipart/form-data skipped]';
    if (req.rawBody && req.rawBody.length > 0) return req.rawBody.toString('utf8');
    if (req.body && typeof req.body === 'object' && Object.keys(req.body as object).length > 0) {
      return JSON.stringify(req.body);
    }
    return null;
  }

  /** Bọc res.write / res.end để giữ lại (tối đa `limit` byte) body response. */
  private captureResponse(res: Response, limit: number) {
    const chunks: Buffer[] = [];
    let captured = 0;
    let total = 0;

    const collect = (chunk: unknown, encoding?: unknown) => {
      if (chunk === undefined || chunk === null || typeof chunk === 'function') return;
      let buffer: Buffer;
      if (Buffer.isBuffer(chunk)) buffer = chunk;
      else if (chunk instanceof Uint8Array) buffer = Buffer.from(chunk);
      else if (typeof chunk === 'string') {
        buffer = Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8');
      } else return;
      total += buffer.length;
      if (captured < limit) {
        const slice = buffer.subarray(0, limit - captured);
        chunks.push(slice);
        captured += slice.length;
      }
    };

    const originalWrite = res.write.bind(res) as (...args: unknown[]) => boolean;
    const originalEnd = res.end.bind(res) as (...args: unknown[]) => Response;
    res.write = ((chunk: unknown, ...rest: unknown[]) => {
      try {
        collect(chunk, rest[0]);
      } catch {
        /* log hỏng không được làm hỏng response */
      }
      return originalWrite(chunk, ...rest);
    }) as Response['write'];
    res.end = ((chunk?: unknown, ...rest: unknown[]) => {
      try {
        collect(chunk, rest[0]);
      } catch {
        /* log hỏng không được làm hỏng response */
      }
      return originalEnd(chunk, ...rest);
    }) as Response['end'];

    return {
      read(contentType: string): string | null {
        if (total === 0) return null;
        const type = contentType.toLowerCase();
        if (!type.includes('json') && !type.startsWith('text/')) {
          return `[binary skipped: ${contentType || 'unknown'}, ${total} bytes]`;
        }
        return Buffer.concat(chunks).toString('utf8');
      },
    };
  }
}
