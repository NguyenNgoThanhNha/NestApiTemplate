import { Prisma } from '../../generated/prisma/client';
import { MODEL_METADATA } from '../../generated/model-metadata';
import { applyWriteAudit, metadataOf, softDeleteData, type AuditActorProvider } from './audit-fields';
import { filterProjection, withNotDeleted } from './soft-delete-filter';

type Args = Record<string, unknown>;

/** Phần delegate cần dùng khi đổi delete → update (Prisma không có kiểu tĩnh cho context động). */
interface WritableDelegate {
  update(args: Args): Promise<unknown>;
  updateMany(args: Args): Promise<unknown>;
}

const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

const lowerFirst = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/**
 * `delete` / `deleteMany` trên model có IsDeleted → `update` / `updateMany` (IsDeleted = true + Updated*).
 * Viết ở tầng model (không phải query hook) để đổi được loại thao tác mà vẫn chạy trong transaction hiện tại.
 */
function softDeleteModelOverrides(actor: AuditActorProvider): Record<string, unknown> {
  const overrides: Record<string, unknown> = {};
  for (const [model, meta] of Object.entries(MODEL_METADATA)) {
    if (!meta.softDelete) continue;
    overrides[lowerFirst(model)] = {
      async delete(this: unknown, args: Args) {
        const ctx = Prisma.getExtensionContext(this) as unknown as WritableDelegate;
        const { where, ...rest } = args;
        return ctx.update({ ...rest, where, data: softDeleteData(actor()) });
      },
      async deleteMany(this: unknown, args?: Args) {
        const ctx = Prisma.getExtensionContext(this) as unknown as WritableDelegate;
        return ctx.updateMany({
          where: args?.where,
          limit: args?.limit,
          data: softDeleteData(actor()),
        });
      },
    };
  }
  return overrides;
}

/**
 * Tương đương `AuditSaveChangesInterceptor` + global query filter `!IsDeleted` của template .NET:
 *
 * - create / createMany / upsert(create): điền CreatedDate (UTC), CreatedById, CreatedName nếu chưa có.
 * - update / updateMany / upsert(update): luôn ghi UpdatedDate, UpdatedById, Updater.
 * - nested write (create, createMany, connectOrCreate, update, updateMany, upsert) cũng được điền;
 *   nested delete / deleteMany trên model có IsDeleted → xóa mềm.
 * - delete / deleteMany → xóa mềm.
 * - find* / count / aggregate / groupBy / update*: tự thêm `isDeleted: false` (kể cả filter relation và
 *   relation to-many trong include/select/_count). Muốn đọc bản ghi đã xóa: ghi rõ `isDeleted` trong `where`
 *   (≈ IgnoreQueryFilters) và comment lý do (RULES.md §4.2).
 *
 * Không áp dụng cho `$queryRaw` / `$executeRaw` / stored procedure — tự xử lý IsDeleted trong SQL.
 */
export function auditSoftDeleteExtension(actor: AuditActorProvider) {
  return Prisma.defineExtension((client) => {
    const withQueryHooks = client.$extends({
      name: 'audit-soft-delete',
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            const meta = metadataOf(model);
            if (!meta) return query(args);
            const a: Args = { ...args };

            if (READ_OPERATIONS.has(operation)) {
              a.where = withNotDeleted(model, a.where);
            } else {
              switch (operation) {
                case 'create':
                  a.data = applyWriteAudit(model, 'create', a.data, actor());
                  break;
                case 'createMany': {
                  const now = actor();
                  a.data = Array.isArray(a.data)
                    ? a.data.map((d: unknown) => applyWriteAudit(model, 'create', d, now))
                    : applyWriteAudit(model, 'create', a.data, now);
                  break;
                }
                case 'update':
                case 'updateMany':
                  a.where = withNotDeleted(model, a.where);
                  a.data = applyWriteAudit(model, 'update', a.data, actor());
                  break;
                case 'upsert': {
                  const now = actor();
                  a.where = withNotDeleted(model, a.where);
                  a.create = applyWriteAudit(model, 'create', a.create, now);
                  a.update = applyWriteAudit(model, 'update', a.update, now);
                  break;
                }
              }
            }

            if (a.include) a.include = filterProjection(model, a.include);
            if (a.select) a.select = filterProjection(model, a.select);
            return query(a);
          },
        },
      },
    });
    // Override delete/deleteMany (runtime) — cùng chữ ký với bản gốc nên giữ kiểu của client phía trên.
    const overrides: unknown = softDeleteModelOverrides(actor);
    const withOverrides: unknown = withQueryHooks.$extends({
      name: 'soft-delete-overrides',
      model: overrides as never,
    });
    return withOverrides as typeof withQueryHooks;
  });
}
