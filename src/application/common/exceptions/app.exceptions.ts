import { ConstMessage, formatMessage } from '../../../domain/constants/const-message';

/**
 * Exception chuẩn của ứng dụng — handler chỉ việc `throw`, ProblemDetailsFilter chuyển thành
 * RFC 9457 ProblemDetails (RULES.md §6.1):
 * ValidationException 400 · UnauthorizedException 401 · ForbiddenException 403 · NotFoundException 404 ·
 * ConflictException / DomainError 409.
 *
 * Lưu ý: KHÔNG dùng các HttpException cùng tên của `@nestjs/common` trong handler.
 */
export abstract class AppException extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundException extends AppException {
  constructor(resource: string, key: string | number) {
    super(formatMessage(ConstMessage.notFound, resource, key));
  }
}

export class ForbiddenException extends AppException {
  constructor(message: string = ConstMessage.forbidden) {
    super(message);
  }
}

export class UnauthorizedException extends AppException {
  constructor(message: string = ConstMessage.unauthorized) {
    super(message);
  }
}

export class ConflictException extends AppException {
  constructor(message: string) {
    super(message);
  }
}

/** Lỗi dữ liệu đầu vào — `errors` có key là tên field camelCase (giống ValidationProblemDetails của .NET). */
export class ValidationException extends AppException {
  readonly errors: Record<string, string[]>;

  constructor(errors: Record<string, string[]>);
  constructor(field: string, error: string);
  constructor(fieldOrErrors: string | Record<string, string[]>, error?: string) {
    super(ConstMessage.validationFailed);
    this.errors = typeof fieldOrErrors === 'string' ? { [fieldOrErrors]: [error ?? ''] } : fieldOrErrors;
  }
}
