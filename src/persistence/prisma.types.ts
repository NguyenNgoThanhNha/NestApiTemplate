import { PrismaClient, type Prisma } from '../generated/prisma/client';
import type { SqlDriverAdapterFactory } from '@prisma/driver-adapter-utils';
import { auditSoftDeleteExtension } from './extensions/audit-soft-delete.extension';
import type { AuditActorProvider } from './extensions/audit-fields';

export interface QueryLogEvent {
  query: string;
  params: string;
  durationMs: number;
}

/**
 * Tạo Prisma client đã gắn audit + soft-delete extension (dùng cho app, seed, test).
 * `onQuery`: nhận mọi câu SQL (≈ log `Microsoft.EntityFrameworkCore.Database.Command`) — bật bằng LOG_PRISMA_QUERIES.
 */
export function createAppPrismaClient(
  adapter: SqlDriverAdapterFactory,
  actor: AuditActorProvider,
  onQuery?: (event: QueryLogEvent) => void,
) {
  const base = new PrismaClient({ adapter, log: [{ emit: 'event', level: 'query' }] });
  if (onQuery) base.$on('query', (e) => onQuery({ query: e.query, params: e.params, durationMs: e.duration }));
  return base.$extends(auditSoftDeleteExtension(actor));
}

/** Client Prisma của ứng dụng (đã có extension) — tương đương `ServerApiTemplateDbContext`. */
export type AppPrismaClient = ReturnType<typeof createAppPrismaClient>;

/** Client bên trong `$transaction(async (tx) => ...)`. */
export type TransactionClient = Omit<
  AppPrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends' | '$use'
>;

/** Tên delegate model: 'sysAccount' | 'sysRole' | ... (≈ `DbSet<T>` của EF). */
export type ModelKey = Uncapitalize<Prisma.ModelName>;
