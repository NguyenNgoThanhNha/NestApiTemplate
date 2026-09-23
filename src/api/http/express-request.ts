import type { RequestUser } from '../../persistence/request-context';

declare module 'express-serve-static-core' {
  interface Request {
    /** W3C trace id của request — trùng `traceId` trong ProblemDetails và Sys_LogApi.TraceId. */
    traceId?: string;
    /** Body gốc — express.json lưu lại để ghi log API. */
    rawBody?: Buffer;
    /** Định danh từ JWT (JwtAuthGuard gán). */
    user?: RequestUser;
  }
}

export {};
