import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import '../http/express-request';

/**
 * Định danh user hiện tại (`{ id, email, name }`) từ JWT. Controller hiếm khi cần — handler dùng `ICurrentUser`.
 * `@CurrentUser('id')` để lấy một field.
 */
export const CurrentUser = createParamDecorator((field: 'id' | 'email' | 'name' | undefined, ctx: ExecutionContext) => {
  const user = ctx.switchToHttp().getRequest<Request>().user;
  return field ? user?.[field] : user;
});
