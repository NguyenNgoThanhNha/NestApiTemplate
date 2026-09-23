import { MODEL_METADATA, type ModelMetadata } from '../../generated/model-metadata';

/** Người thực hiện + thời điểm — audit extension chỉ cần chừng này (không phụ thuộc gì dẫn tới DB, RULES.md §9.3). */
export interface AuditActor {
  userId: string | null;
  userName: string | null;
  now: Date;
}

export type AuditActorProvider = () => AuditActor;

type Data = Record<string, unknown>;

/**
 * Model tự quyết định người tạo (bảng lịch sử nghiệp vụ: CreatedById = null nghĩa là "Hệ thống") —
 * tương đương `IExplicitCreator` của .NET: extension KHÔNG tự điền CreatedById/CreatedName.
 * Thêm tên model Prisma vào đây khi cần.
 */
export const EXPLICIT_CREATOR_MODELS: ReadonlySet<string> = new Set<string>([]);

export function metadataOf(model: string | undefined): ModelMetadata | undefined {
  return model ? MODEL_METADATA[model] : undefined;
}

const isObject = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const asArray = <T>(value: T | T[]): T[] => (Array.isArray(value) ? value : [value]);

export function createdFields(model: string, actor: AuditActor, data: Data): Data {
  const result: Data = { ...data };
  if (result.createdDate === undefined) result.createdDate = actor.now;
  if (!EXPLICIT_CREATOR_MODELS.has(model)) {
    if (result.createdById == null) result.createdById = actor.userId;
    if (result.createdName == null) result.createdName = actor.userName;
  }
  return result;
}

export function updatedFields(actor: AuditActor, data: Data): Data {
  return { ...data, updatedDate: actor.now, updatedById: actor.userId, updater: actor.userName };
}

/** Dữ liệu dùng để "xóa" một bản ghi BaseEntity: IsDeleted = true + Updated*. */
export function softDeleteData(actor: AuditActor): Data {
  return updatedFields(actor, { isDeleted: true });
}

/**
 * Điền audit cho `data` của create/update, đệ quy vào nested write của relation
 * (create, createMany, connectOrCreate, upsert, update, updateMany) và đổi nested
 * `delete`/`deleteMany` trên model có IsDeleted thành `updateMany` (xóa mềm).
 */
export function applyWriteAudit(model: string, mode: 'create' | 'update', data: unknown, actor: AuditActor): unknown {
  if (!isObject(data)) return data;
  const meta = metadataOf(model);
  if (!meta) return data;

  let result: Data = { ...data };
  if (meta.audited) result = mode === 'create' ? createdFields(model, actor, result) : updatedFields(actor, result);

  for (const [field, relation] of Object.entries(meta.relations)) {
    const nested = result[field];
    if (!isObject(nested)) continue;
    result[field] = applyNestedWrite(relation.model, relation.isList, nested, actor);
  }
  return result;
}

function applyNestedWrite(target: string, isList: boolean, nested: Data, actor: AuditActor): Data {
  const targetMeta = metadataOf(target);
  const out: Data = { ...nested };
  const create = (d: unknown) => applyWriteAudit(target, 'create', d, actor);
  const update = (d: unknown) => applyWriteAudit(target, 'update', d, actor);

  if (out.create !== undefined) out.create = Array.isArray(out.create) ? out.create.map(create) : create(out.create);
  if (isObject(out.createMany) && out.createMany.data !== undefined) {
    const d = out.createMany.data;
    out.createMany = { ...out.createMany, data: Array.isArray(d) ? d.map(create) : create(d) };
  }
  if (out.connectOrCreate !== undefined) {
    out.connectOrCreate = asArray(out.connectOrCreate).map((c) =>
      isObject(c) ? { ...c, create: create(c.create) } : c,
    );
    if (!isList) out.connectOrCreate = (out.connectOrCreate as unknown[])[0];
  }
  if (out.upsert !== undefined) {
    const mapUpsert = (u: unknown) => (isObject(u) ? { ...u, create: create(u.create), update: update(u.update) } : u);
    out.upsert = Array.isArray(out.upsert) ? out.upsert.map(mapUpsert) : mapUpsert(out.upsert);
  }
  if (out.update !== undefined) {
    const mapUpdate = (u: unknown) =>
      isObject(u) && isObject(u.data) && (isList || 'where' in u) ? { ...u, data: update(u.data) } : update(u);
    out.update = Array.isArray(out.update) ? out.update.map(mapUpdate) : mapUpdate(out.update);
  }
  if (out.updateMany !== undefined) {
    const mapMany = (u: unknown) => (isObject(u) ? { ...u, data: update(u.data) } : u);
    out.updateMany = Array.isArray(out.updateMany) ? out.updateMany.map(mapMany) : mapMany(out.updateMany);
  }

  if (targetMeta?.softDelete) {
    const soft = softDeleteData(actor);
    if (isList) {
      const extra: Data[] = [];
      if (out.delete !== undefined) extra.push(...asArray(out.delete).map((w) => ({ where: w as Data, data: soft })));
      if (out.deleteMany !== undefined)
        extra.push(...asArray(out.deleteMany).map((w) => ({ where: w as Data, data: soft })));
      if (extra.length > 0) {
        out.updateMany = [...(out.updateMany === undefined ? [] : asArray(out.updateMany as Data)), ...extra];
        delete out.delete;
        delete out.deleteMany;
      }
    } else if (out.delete !== undefined && out.delete !== false) {
      out.update = soft;
      delete out.delete;
    }
  }
  return out;
}
