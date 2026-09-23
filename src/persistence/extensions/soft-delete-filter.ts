import { metadataOf } from './audit-fields';

type Data = Record<string, unknown>;

const isObject = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const NOT_DELETED = { isDeleted: false } as const;

/**
 * Tương đương global query filter `!IsDeleted` của EF Core, áp cho:
 * - `where` cấp cao nhất (trừ khi caller tự ghi `isDeleted` — cách "IgnoreQueryFilters" có chủ đích, phải comment lý do),
 * - filter theo relation (`some` / `every` / `none` / `is` / `isNot` / lọc trực tiếp to-one),
 * - relation to-many trong `include` / `select` / `_count`.
 */
export function withNotDeleted(model: string, where: unknown): Data {
  const meta = metadataOf(model);
  const filtered = filterRelations(model, isObject(where) ? where : {});
  if (!meta?.softDelete || 'isDeleted' in filtered) return filtered;
  return { ...filtered, ...NOT_DELETED };
}

/** Chỉ đệ quy vào relation filter (không thêm isDeleted ở cấp hiện tại). */
export function filterRelations(model: string, where: unknown): Data {
  if (!isObject(where)) return where as Data;
  const meta = metadataOf(model);
  if (!meta) return where;
  const out: Data = { ...where };

  for (const key of ['AND', 'OR', 'NOT'] as const) {
    const value = out[key];
    if (Array.isArray(value)) out[key] = value.map((w) => filterRelations(model, w));
    else if (isObject(value)) out[key] = filterRelations(model, value);
  }

  for (const [field, relation] of Object.entries(meta.relations)) {
    const value = out[field];
    if (!isObject(value)) continue;
    const targetSoft = metadataOf(relation.model)?.softDelete ?? false;
    const inner = (w: unknown) => (targetSoft ? withNotDeleted(relation.model, w) : filterRelations(relation.model, w));

    if (relation.isList) {
      const next: Data = { ...value };
      if (isObject(value.some)) next.some = inner(value.some);
      if (isObject(value.none)) next.none = inner(value.none);
      if (isObject(value.every)) {
        next.every = targetSoft
          ? { OR: [{ isDeleted: true }, filterRelations(relation.model, value.every)] }
          : filterRelations(relation.model, value.every);
      }
      out[field] = next;
    } else if ('is' in value || 'isNot' in value) {
      const next: Data = { ...value };
      if (isObject(value.is)) next.is = inner(value.is);
      if (isObject(value.isNot)) next.isNot = inner(value.isNot);
      out[field] = next;
    } else {
      out[field] = inner(value);
    }
  }
  return out;
}

/** Thêm `where: { isDeleted: false }` cho relation to-many trong include/select/_count (đệ quy). */
export function filterProjection(model: string, projection: unknown): unknown {
  if (!isObject(projection)) return projection;
  const meta = metadataOf(model);
  if (!meta) return projection;
  const out: Data = { ...projection };

  for (const [field, relation] of Object.entries(meta.relations)) {
    const value = out[field];
    if (value === undefined || value === false) continue;
    const targetSoft = metadataOf(relation.model)?.softDelete ?? false;
    const args: Data = isObject(value) ? { ...value } : {};

    if (isObject(args.include)) args.include = filterProjection(relation.model, args.include);
    if (isObject(args.select)) args.select = filterProjection(relation.model, args.select);
    if (relation.isList) {
      args.where = targetSoft
        ? withNotDeleted(relation.model, args.where)
        : filterRelations(relation.model, args.where);
      out[field] = args;
    } else {
      out[field] = isObject(value) ? args : value;
    }
  }

  if (out._count !== undefined) out._count = filterCount(model, out._count);
  return out;
}

function filterCount(model: string, count: unknown): unknown {
  const meta = metadataOf(model);
  if (!meta) return count;
  const listRelations = Object.entries(meta.relations).filter(([, r]) => r.isList);

  // `_count: true` → đếm mọi relation to-many, mỗi relation bỏ qua bản ghi đã xóa mềm.
  const select: Data =
    count === true
      ? Object.fromEntries(listRelations.map(([f]) => [f, true]))
      : isObject(count) && isObject(count.select)
        ? { ...count.select }
        : {};

  for (const [field, relation] of listRelations) {
    const value = select[field];
    if (value === undefined || value === false) continue;
    const args: Data = isObject(value) ? { ...value } : {};
    const targetSoft = metadataOf(relation.model)?.softDelete ?? false;
    args.where = targetSoft ? withNotDeleted(relation.model, args.where) : filterRelations(relation.model, args.where);
    select[field] = args;
  }
  return { select };
}
