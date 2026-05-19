import { Prisma, PrismaClient } from '../../../generated/prisma/client';
import { SqlParameterInput, SpParams } from '../stored-procedure/stored-procedure.types';

/**
 * Map tên repository → Prisma delegate tương ứng.
 * Tương đương `DbSet<T>` trong EF Core (.NET).
 */
export type PrismaRepositories = {
  sysAccount: PrismaClient['sysAccount'];
  sysDevice: PrismaClient['sysDevice'];
  sysActivity: PrismaClient['sysActivity'];
  sysRole: PrismaClient['sysRole'];
  sysUserRole: PrismaClient['sysUserRole'];
  sysRoleActivity: PrismaClient['sysRoleActivity'];
  sysUserActivity: PrismaClient['sysUserActivity'];
};

export type RepositoryName = keyof PrismaRepositories;

/** Client Prisma bên trong `$transaction` — mọi query dùng client này cùng transaction */
export type TransactionClient = Prisma.TransactionClient;

/**
 * Hợp đồng Unit of Work — mirror `IUnitOfWork` (.NET).
 *
 * Service layer chỉ phụ thuộc interface này (inject `UnitOfWork` implementation).
 */
export interface IUnitOfWork {
  /** Truy cập repository generic: `repository('sysRole')` ≡ `Repository<SysRole>()` */
  repository<K extends RepositoryName>(name: K): PrismaRepositories[K];

  sysAccount: PrismaRepositories['sysAccount'];
  sysDevice: PrismaRepositories['sysDevice'];
  sysActivity: PrismaRepositories['sysActivity'];
  sysRole: PrismaRepositories['sysRole'];
  sysUserRole: PrismaRepositories['sysUserRole'];
  sysRoleActivity: PrismaRepositories['sysRoleActivity'];
  sysUserActivity: PrismaRepositories['sysUserActivity'];

  /** Lưu thay đổi (Prisma: no-op trả 1; giữ cho tương thích API .NET) */
  saveChanges(): Promise<number>;
  saveChangesAsync(): Promise<number>;

  /** Transaction — xem `UnitOfWork.executeInTransaction` */
  executeInTransaction<T>(work: (uow: IUnitOfWork) => Promise<T>): Promise<T>;

  /** Gọi SP trả một bảng (DataTable) */
  executeStoreProcedure(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<Record<string, unknown>[]>;

  /** Gọi SP map sang mảng kiểu T */
  executeStoreProcedureTyped<T extends Record<string, unknown>>(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<T[]>;

  /** Gọi SP trả nhiều bảng (DataSet) */
  executeStoreProcedureGetMultiTables(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<Record<string, unknown>[][]>;

  /** SP với tham số object động */
  queryMultiple<T extends Record<string, unknown>>(
    storeProcedure: string,
    param: Record<string, unknown>,
  ): Promise<T[]>;

  /** Scalar SQL function: `SELECT dbo.fn(...)` */
  executeScalarFunction<T>(functionName: string, data: Record<string, unknown>): Promise<T>;

  /** Table-valued function: `SELECT * FROM dbo.fn(...)` */
  executeReaderFunction<T extends Record<string, unknown>>(
    functionName: string,
    data: Record<string, unknown>,
  ): Promise<T[]>;
}
