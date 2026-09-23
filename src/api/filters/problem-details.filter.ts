import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  ValidationException,
} from '../../application/common/exceptions/app.exceptions';
import { Prisma } from '../../generated/prisma/client';
import { ConstMessage } from '../../domain/constants/const-message';
import { DomainError } from '../../domain/errors/domain.error';
import { createProblem, ProblemDetails, writeProblem } from '../http/problem-details';

/**
 * Ánh xạ exception → RFC 9457 ProblemDetails (≈ GlobalExceptionHandler .NET, RULES.md §6):
 * ValidationException 400 (+ errors) · UnauthorizedException 401 · ForbiddenException 403 ·
 * NotFoundException / Prisma P2025 404 · ConflictException / DomainError / Prisma P2002, P2034 409 ·
 * HttpException của Nest (404 route, 429 throttler, 400 body...) theo status · còn lại 500 (không lộ chi tiết).
 * `traceId` trùng Sys_LogApi.TraceId để tra log.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception;
    const req = host.switchToHttp().getRequest<Request>();
    const res = host.switchToHttp().getResponse<Response>();

    const problem = this.toProblem(req, exception);
    if (problem.status >= 500) {
      this.logger.error({ err: exception, traceId: problem.traceId }, 'Unhandled exception');
    } else {
      this.logger.log(
        { status: problem.status, traceId: problem.traceId },
        `Request failed with ${problem.status}: ${exception instanceof Error ? exception.message : String(exception)}`,
      );
    }
    writeProblem(res, problem);
  }

  private toProblem(req: Request, exception: unknown): ProblemDetails {
    if (exception instanceof ValidationException) {
      return createProblem(req, 400, { detail: exception.message, errors: exception.errors });
    }
    if (exception instanceof UnauthorizedException) return createProblem(req, 401, { detail: exception.message });
    if (exception instanceof ForbiddenException) return createProblem(req, 403, { detail: exception.message });
    if (exception instanceof NotFoundException) return createProblem(req, 404, { detail: exception.message });
    if (exception instanceof ConflictException || exception instanceof DomainError) {
      return createProblem(req, 409, { detail: exception.message });
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2025':
          return createProblem(req, 404, { detail: 'Bản ghi không tồn tại.' });
        case 'P2002':
          return createProblem(req, 409, { title: 'Xung đột dữ liệu', detail: 'Dữ liệu bị trùng.' });
        case 'P2034':
          return createProblem(req, 409, { title: 'Xung đột dữ liệu', detail: ConstMessage.concurrencyConflict });
      }
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const detail = status < 500 ? httpExceptionMessage(exception) : ConstMessage.internalError;
      return createProblem(req, status, { detail });
    }

    return createProblem(req, 500, { detail: ConstMessage.internalError });
  }
}

function httpExceptionMessage(exception: HttpException): string {
  const response = exception.getResponse();
  if (typeof response === 'string') return response;
  const message = (response as { message?: unknown }).message;
  if (Array.isArray(message)) return message.join('; ');
  return typeof message === 'string' ? message : exception.message;
}
