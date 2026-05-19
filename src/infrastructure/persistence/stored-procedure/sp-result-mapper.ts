/**
 * Chuyển một dòng kết quả SQL (object key = tên cột) sang kiểu T.
 * So khớp tên cột **không phân biệt hoa thường** — giống reflection map cột → property trong .NET `Read<T>`.
 *
 * @param row Một dòng từ `recordset`
 * @param ctor Tuỳ chọn: class constructor nếu cần instance có prototype
 */
export function mapRowToObject<T extends Record<string, unknown>>(
  row: Record<string, unknown>,
  ctor?: new () => T,
): T {
  const target = (ctor ? new ctor() : {}) as T;
  for (const [key, value] of Object.entries(row)) {
    const prop =
      Object.keys(target as object).find((k) => k.toLowerCase() === key.toLowerCase()) ?? key;
    (target as Record<string, unknown>)[prop] = value === null ? undefined : value;
  }
  return target;
}

/**
 * Map toàn bộ mảng dòng SQL sang `T[]`.
 * Trả về mảng rỗng nếu `rows` null/undefined/không có phần tử.
 */
export function mapRowsToList<T extends Record<string, unknown>>(
  rows: Record<string, unknown>[] | undefined,
  ctor?: new () => T,
): T[] {
  if (!rows?.length) return [];
  return rows.map((row) => mapRowToObject<T>(row, ctor));
}
