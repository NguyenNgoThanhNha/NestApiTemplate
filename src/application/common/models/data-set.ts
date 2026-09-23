export type DataRow = Record<string, unknown>;

/**
 * Kết quả stored procedure nhiều bảng (≈ `DataSet` của .NET). Đọc tuần tự theo thứ tự bảng SP trả về:
 *
 * ```ts
 * const reader = (await unitOfWork.executeStoredProcedureGetMultiTables('[dbo].[usp_Report]', { '@From': from }))
 *   .toSimpleRead();
 * const summary = reader.tryRead<SummaryRow>();   // bảng 0
 * const details = reader.tryRead<DetailRow>();    // bảng 1
 * ```
 */
export class DataSet {
  constructor(readonly tables: DataRow[][]) {}

  /** ≈ `.ToDataSetSimpleRead()` */
  toSimpleRead(): DataSetSimpleRead {
    return new DataSetSimpleRead(this.tables);
  }
}

export class DataSetSimpleRead {
  private index = 0;

  constructor(private readonly tables: DataRow[][]) {}

  /**
   * ≈ `.TryRead<T>()`: đọc bảng kế tiếp và map sang T theo tên cột (không phân biệt hoa thường, cột
   * `FullName` → field `fullName`). Hết bảng thì trả mảng rỗng.
   */
  tryRead<T extends object = DataRow>(): T[] {
    const table = this.tables[this.index++];
    if (!table) return [];
    return table.map((row) => mapRow<T>(row));
  }
}

function mapRow<T>(row: DataRow): T {
  const out: DataRow = {};
  for (const [column, value] of Object.entries(row)) {
    const key = column.length > 0 ? column.charAt(0).toLowerCase() + column.slice(1) : column;
    out[key] = value;
  }
  return out as T;
}
