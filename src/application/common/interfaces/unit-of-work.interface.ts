import type { ModelKey, TransactionClient } from '../../../persistence/prisma.types';
import type { DataSet } from '../models/data-set';

/** Tham số stored procedure: key có tiền tố '@' (giống Hashtable của .NET): `{ '@UserId': id }`. */
export type StoredProcedureParams = Record<string, unknown>;

/**
 * Cửa truy cập dữ liệu DUY NHẤT cho handler (chuẩn BE §5, RULES.md §3). Handler inject `IUnitOfWork`,
 * KHÔNG inject PrismaService / PrismaClient, KHÔNG tự tạo connection.
 *
 * Mỗi handler ghi: nhiều lệnh ghi → bọc trong ĐÚNG MỘT `executeInTransaction` (tương đương gọi
 * `SaveChangesAsync` một lần ở cuối). Repository lấy bên trong callback tự tham gia transaction.
 */
export abstract class IUnitOfWork {
  /**
   * Delegate Prisma của model (≈ `Repository<T>()` / `DbSet<T>`) — tự dùng transaction hiện tại nếu có.
   * Audit + xóa mềm + lọc IsDeleted được áp tự động (persistence/extensions).
   */
  abstract repository<K extends ModelKey>(model: K): TransactionClient[K];

  /** Client hiện tại (transaction nếu đang ở trong `executeInTransaction`) — dùng cho `$queryRaw` có tham số. */
  abstract get db(): TransactionClient;

  /** Chạy `work` trong một transaction; lồng nhau thì dùng lại transaction ngoài. */
  abstract executeInTransaction<T>(work: () => Promise<T>): Promise<T>;

  /**
   * Gọi stored procedure trả nhiều bảng (≈ `ExecuteStoreProcedureGetMultiTables`), tên SP dạng `[dbo].[usp_X]`,
   * tham số `{ '@Param': value }`. Chỉ dùng cho báo cáo / màn lọc phức tạp (RULES.md §3.7).
   */
  abstract executeStoredProcedureGetMultiTables(
    storedProcedure: string,
    params?: StoredProcedureParams,
  ): Promise<DataSet>;
}
