import type { ClsStore } from 'nestjs-cls';
import type { TransactionClient } from './prisma.types';

/** Định danh lấy từ JWT (sub, email, name) — JWT KHÔNG chứa quyền (RULES.md §5.6). */
export interface RequestUser {
  id: string;
  email: string;
  name: string;
}

/**
 * Dữ liệu gắn với một request (nestjs-cls, AsyncLocalStorage) — tương đương HttpContext.User + scope DI của .NET.
 * - `user`: JwtAuthGuard gán sau khi xác thực. Audit extension đọc để điền CreatedById/UpdatedById...
 * - `tx`: transaction Prisma hiện tại (UnitOfWork.executeInTransaction) — repository tự dùng nó.
 * - `permissions`: quyền hiệu lực đã tra trong request này (tránh tra lặp).
 */
export interface AppClsStore extends ClsStore {
  user?: RequestUser;
  tx?: TransactionClient;
  permissions?: unknown;
}

export const CLS_USER = 'user' as const;
export const CLS_TX = 'tx' as const;
export const CLS_PERMISSIONS = 'permissions' as const;
