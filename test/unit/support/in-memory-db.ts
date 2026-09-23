import { randomUUID } from 'node:crypto';
import { IUnitOfWork } from '../../../src/application/common/interfaces/unit-of-work.interface';
import type { DataSet } from '../../../src/application/common/models/data-set';
import { FakeClock } from '../../../src/domain/common/clock';
import type { RelationMetadata } from '../../../src/generated/model-metadata';
import {
  applyWriteAudit,
  metadataOf,
  softDeleteData,
  type AuditActor,
} from '../../../src/persistence/extensions/audit-fields';
import { filterProjection, withNotDeleted } from '../../../src/persistence/extensions/soft-delete-filter';
import type { ModelKey, TransactionClient } from '../../../src/persistence/prisma.types';

type Row = Record<string, unknown>;
type Args = Record<string, any>;

/** Giá trị mặc định cột (≈ @default trong schema.prisma). */
const COLUMN_DEFAULTS: Record<string, Row> = {
  SysAccount: { isActive: true, passwordResetTokenHash: null, passwordResetTokenExpiresAt: null },
  SysRole: { description: null, roleType: null },
  SysRefreshToken: { revokedAt: null, replacedByTokenHash: null },
};

const isObject = (v: unknown): v is Row =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date);
const modelName = (key: string) => key.charAt(0).toUpperCase() + key.slice(1);

/**
 * CSDL trong bộ nhớ cho unit test (≈ `TestDb` InMemory của .NET): mô phỏng một tập con API delegate của Prisma
 * (find*, count, create, createMany, update, updateMany, delete, deleteMany, select/include/_count, relation filter)
 * và chạy QUA CÙNG các hàm audit / soft-delete mà Prisma extension dùng — nên test kiểm được cả audit + lọc IsDeleted.
 */
export class InMemoryDb {
  readonly clock = new FakeClock(new Date('2026-01-01T00:00:00.000Z'));
  user: { id: string; name: string } | null = null;
  private readonly tables = new Map<string, Row[]>();

  actor(): AuditActor {
    return { userId: this.user?.id ?? null, userName: this.user?.name ?? null, now: this.clock.now() };
  }

  rows(model: string): Row[] {
    let table = this.tables.get(model);
    if (!table) this.tables.set(model, (table = []));
    return table;
  }

  delegate(key: ModelKey): InMemoryDelegate {
    return new InMemoryDelegate(this, modelName(key));
  }

  // --------------------------------------------------------------- evaluation
  matches(model: string, row: Row, where: unknown): boolean {
    if (!isObject(where)) return true;
    const meta = metadataOf(model);
    for (const [key, value] of Object.entries(where)) {
      if (value === undefined) continue;
      if (key === 'AND') {
        if (!(Array.isArray(value) ? value : [value]).every((w) => this.matches(model, row, w))) return false;
      } else if (key === 'OR') {
        if (!(value as unknown[]).some((w) => this.matches(model, row, w))) return false;
      } else if (key === 'NOT') {
        if ((Array.isArray(value) ? value : [value]).some((w) => this.matches(model, row, w))) return false;
      } else if (meta?.relations[key]) {
        if (!this.matchesRelation(meta.relations[key], row, value)) return false;
      } else if (!matchesScalar(row[key], value)) {
        return false;
      }
    }
    return true;
  }

  related(relation: RelationMetadata, row: Row): Row[] {
    return this.rows(relation.model).filter((r) =>
      relation.fields.every((f, i) => equalValues(r[relation.references[i]], row[f])),
    );
  }

  private matchesRelation(relation: RelationMetadata, row: Row, filter: unknown): boolean {
    const related = this.related(relation, row);
    if (!isObject(filter)) return filter === null ? related.length === 0 : true;
    if (relation.isList) {
      if (filter.some !== undefined && !related.some((r) => this.matches(relation.model, r, filter.some))) return false;
      if (filter.none !== undefined && related.some((r) => this.matches(relation.model, r, filter.none))) return false;
      if (filter.every !== undefined && !related.every((r) => this.matches(relation.model, r, filter.every)))
        return false;
      return true;
    }
    const target = related[0];
    if ('is' in filter || 'isNot' in filter) {
      if (
        filter.is !== undefined &&
        !(filter.is === null ? !target : !!target && this.matches(relation.model, target, filter.is))
      )
        return false;
      if (
        filter.isNot !== undefined &&
        (filter.isNot === null ? !target : !!target && this.matches(relation.model, target, filter.isNot))
      )
        return false;
      return true;
    }
    return !!target && this.matches(relation.model, target, filter);
  }

  project(model: string, row: Row, args: Args): Row {
    const meta = metadataOf(model)!;
    const select = args.select as Row | undefined;
    const include = args.include as Row | undefined;
    const out: Row = {};
    if (!select) for (const [k, v] of Object.entries(row)) if (!meta.relations[k]) out[k] = v;
    const spec = select ?? include ?? {};
    for (const [key, value] of Object.entries(spec)) {
      if (value === false || value === undefined) continue;
      const relation = meta.relations[key];
      if (key === '_count') {
        const counts: Row = {};
        for (const [rel, relArgs] of Object.entries((value as Row).select as Row)) {
          const r = meta.relations[rel];
          counts[rel] = this.related(r, row).filter((x) => this.matches(r.model, x, (relArgs as Row).where)).length;
        }
        out._count = counts;
      } else if (relation) {
        const relArgs = isObject(value) ? value : {};
        const rows = this.related(relation, row).filter((r) => this.matches(relation.model, r, relArgs.where));
        const projected = rows.map((r) => this.project(relation.model, r, relArgs));
        out[key] = relation.isList ? projected : (projected[0] ?? null);
      } else {
        out[key] = row[key];
      }
    }
    return out;
  }

  insert(model: string, data: Row): Row {
    const meta = metadataOf(model)!;
    const row: Row = { ...(meta.softDelete ? { isDeleted: false } : {}) };
    const nested: Array<[RelationMetadata, Row]> = [];
    for (const [key, value] of Object.entries(data)) {
      if (meta.relations[key]) nested.push([meta.relations[key], value as Row]);
      else row[key] = value;
    }
    if (row.id === undefined) row.id = randomUUID();
    if (meta.softDelete && row.createdDate === undefined) row.createdDate = this.clock.now();
    for (const [field, value] of Object.entries(COLUMN_DEFAULTS[model] ?? {})) row[field] ??= value;
    this.rows(model).push(row);

    for (const [relation, write] of nested) {
      const creates = write.create === undefined ? [] : Array.isArray(write.create) ? write.create : [write.create];
      for (const child of creates as Row[]) {
        const fk: Row = {};
        relation.references.forEach((ref, i) => (fk[ref] = row[relation.fields[i]]));
        this.insert(relation.model, { ...child, ...fk });
      }
    }
    return row;
  }
}

export class InMemoryDelegate {
  constructor(
    private readonly db: InMemoryDb,
    private readonly model: string,
  ) {}

  private get meta() {
    return metadataOf(this.model)!;
  }

  private select(args: Args = {}): Row[] {
    const where = withNotDeleted(this.model, args.where);
    let rows = this.db.rows(this.model).filter((r) => this.db.matches(this.model, r, where));
    const orderBy = args.orderBy ? (Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy]) : [];
    rows = [...rows].sort((a, b) => {
      for (const o of orderBy as Row[]) {
        const [field, dir] = Object.entries(o)[0] as [string, string];
        const cmp = toText(a[field]).localeCompare(toText(b[field]));
        if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
      }
      return 0;
    });
    if (args.skip) rows = rows.slice(args.skip as number);
    if (args.take !== undefined) rows = rows.slice(0, args.take as number);
    return rows;
  }

  private shape(args: Args): Args {
    return {
      ...(args.select ? { select: filterProjection(this.model, args.select) } : {}),
      ...(args.include ? { include: filterProjection(this.model, args.include) } : {}),
    };
  }

  async findMany(args: Args = {}) {
    return this.select(args).map((r) => this.db.project(this.model, r, this.shape(args)));
  }

  async findFirst(args: Args = {}) {
    return (await this.findMany({ ...args, take: 1 }))[0] ?? null;
  }

  async count(args: Args = {}) {
    return this.select({ where: args.where }).length;
  }

  async create(args: Args) {
    const data = applyWriteAudit(this.model, 'create', args.data, this.db.actor()) as Row;
    const row = this.db.insert(this.model, data);
    return this.db.project(this.model, row, this.shape(args));
  }

  async createMany(args: Args) {
    const items = (Array.isArray(args.data) ? args.data : [args.data]) as Row[];
    for (const data of items) await this.create({ data });
    return { count: items.length };
  }

  async update(args: Args) {
    const [row] = this.select({ where: args.where });
    if (!row) throw Object.assign(new Error('Record to update not found.'), { code: 'P2025' });
    Object.assign(row, this.scalars(applyWriteAudit(this.model, 'update', args.data, this.db.actor()) as Row));
    return this.db.project(this.model, row, this.shape(args));
  }

  async updateMany(args: Args) {
    const rows = this.select({ where: args.where });
    const data = this.scalars(applyWriteAudit(this.model, 'update', args.data, this.db.actor()) as Row);
    rows.forEach((r) => Object.assign(r, data));
    return { count: rows.length };
  }

  async delete(args: Args) {
    if (!this.meta.softDelete) throw new Error('Hard delete không hỗ trợ trong InMemoryDb');
    return this.update({ where: args.where, data: softDeleteData(this.db.actor()) });
  }

  async deleteMany(args: Args = {}) {
    if (!this.meta.softDelete) {
      const table = this.db.rows(this.model);
      const keep = table.filter((r) => !this.db.matches(this.model, r, args.where));
      const count = table.length - keep.length;
      table.splice(0, table.length, ...keep);
      return { count };
    }
    return this.updateMany({ where: args.where, data: softDeleteData(this.db.actor()) });
  }

  private scalars(data: Row): Row {
    return Object.fromEntries(Object.entries(data).filter(([k]) => !this.meta.relations[k]));
  }
}

/** UnitOfWork thật-giống cho handler / service: repository = InMemoryDelegate, transaction = chạy thẳng. */
export class InMemoryUnitOfWork extends IUnitOfWork {
  constructor(readonly store: InMemoryDb = new InMemoryDb()) {
    super();
  }

  repository<K extends ModelKey>(model: K): TransactionClient[K] {
    return this.store.delegate(model) as unknown as TransactionClient[K];
  }

  get db(): TransactionClient {
    throw new Error('Raw SQL không hỗ trợ trong InMemoryUnitOfWork');
  }

  executeInTransaction<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }

  executeStoredProcedureGetMultiTables(): Promise<DataSet> {
    throw new Error('Stored procedure không hỗ trợ trong InMemoryUnitOfWork');
  }
}

function toText(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
}

function equalValues(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() === b.toLowerCase();
  return a === b;
}

function matchesScalar(actual: unknown, condition: unknown): boolean {
  if (!isObject(condition)) return equalValues(actual, condition);
  for (const [op, expected] of Object.entries(condition)) {
    if (expected === undefined) continue;
    switch (op) {
      case 'equals':
        if (!equalValues(actual, expected)) return false;
        break;
      case 'in':
        if (!(expected as unknown[]).some((e) => equalValues(actual, e))) return false;
        break;
      case 'notIn':
        if ((expected as unknown[]).some((e) => equalValues(actual, e))) return false;
        break;
      case 'not':
        if (isObject(expected) ? matchesScalar(actual, expected) : equalValues(actual, expected)) return false;
        break;
      case 'contains':
        if (!toText(actual).toLowerCase().includes(toText(expected).toLowerCase())) return false;
        break;
      case 'lt':
      case 'lte':
      case 'gt':
      case 'gte': {
        if (actual === null || actual === undefined) return false;
        const a = actual instanceof Date ? actual.getTime() : Number(actual);
        const e = expected instanceof Date ? expected.getTime() : Number(expected);
        if (
          (op === 'lt' && !(a < e)) ||
          (op === 'lte' && !(a <= e)) ||
          (op === 'gt' && !(a > e)) ||
          (op === 'gte' && !(a >= e))
        )
          return false;
        break;
      }
      default:
        throw new Error(`Toán tử '${op}' chưa hỗ trợ trong InMemoryDb`);
    }
  }
  return true;
}
