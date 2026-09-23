import { ValidationPipe, type ValidationError } from '@nestjs/common';
import { ValidationException } from '../../application/common/exceptions/app.exceptions';

/**
 * Gom lỗi class-validator thành `{ "field": ["message"] }` với key camelCase theo đường dẫn
 * (`activities[0].activityId`) — cùng dạng `errors` của ValidationProblemDetails .NET.
 */
export function toValidationErrors(errors: ValidationError[], parent = ''): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const error of errors) {
    const key = /^\d+$/.test(error.property)
      ? `${parent}[${error.property}]`
      : parent
        ? `${parent}.${error.property}`
        : error.property;
    if (error.constraints) {
      const messages = Object.values(error.constraints);
      result[key] = [...(result[key] ?? []), ...messages.filter((m) => !(result[key] ?? []).includes(m))];
    }
    if (error.children?.length) Object.assign(result, toValidationErrors(error.children, key));
  }
  return result;
}

/** ValidationPipe toàn cục: whitelist (bỏ field lạ — `id` từ route không nhận từ body), transform sang class. */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidUnknownValues: false,
    validationError: { target: false, value: false },
    exceptionFactory: (errors) => new ValidationException(toValidationErrors(errors)),
  });
}
