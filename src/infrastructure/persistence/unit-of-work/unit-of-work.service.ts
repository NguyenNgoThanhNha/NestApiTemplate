import { Injectable, Optional, Scope } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StoredProcedureService } from '../stored-procedure/stored-procedure.service';
import { SqlParameterInput, SpParams } from '../stored-procedure/stored-procedure.types';
import {
  IUnitOfWork,
  PrismaRepositories,
  RepositoryName,
  TransactionClient,
} from './unit-of-work.interface';

type DbClient = PrismaService | TransactionClient;

/**
 * Unit of Work — lớp trung tâm truy cập dữ liệu (migrate từ .NET `IUnitOfWork`).
 *
 * - **Prisma**: CRUD qua `repository('sysAccount')` hoặc getter `sysRole`, ...
 * - **Stored Procedure**: delegate sang `StoredProcedureService` (cùng interface với .NET)
 *
 * Scope `REQUEST`: mỗi HTTP request có một instance riêng (tương tự scoped UoW trong ASP.NET).
 */
@Injectable({ scope: Scope.REQUEST })
export class UnitOfWork implements IUnitOfWork {
  /** Client thực thi query — `PrismaService` hoặc transaction client khi đang trong `$transaction` */
  private readonly client: DbClient;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sp: StoredProcedureService,
    @Optional() client?: DbClient,
  ) {
    this.client = client ?? prisma;
  }

  /**
   * Truy cập repository theo tên — tương đương `.NET Repository<T>()`.
   *
   * @example
   * this.uow.repository('sysAccount').findMany({ where: { isDeleted: false } });
   */
  repository<K extends RepositoryName>(name: K): PrismaRepositories[K] {
    return this.client[name] as PrismaRepositories[K];
  }

  /** Shortcut tới bảng `Template_Sys_Account` */
  get sysAccount() {
    return this.repository('sysAccount');
  }

  /** Shortcut tới bảng thiết bị đăng nhập (refresh token, UDID) */
  get sysDevice() {
    return this.repository('sysDevice');
  }

  /** Shortcut tới bảng chức năng / activity (quyền CRUD theo mã) */
  get sysActivity() {
    return this.repository('sysActivity');
  }

  /** Shortcut tới bảng vai trò */
  get sysRole() {
    return this.repository('sysRole');
  }

  /** Shortcut tới bảng gán user ↔ role */
  get sysUserRole() {
    return this.repository('sysUserRole');
  }

  /** Shortcut tới bảng gán role ↔ activity (quyền C/R/U/D) */
  get sysRoleActivity() {
    return this.repository('sysRoleActivity');
  }

  /** Shortcut tới bảng gán user ↔ activity (override quyền theo user) */
  get sysUserActivity() {
    return this.repository('sysUserActivity');
  }

  /**
   * Tương đương `SaveChanges()` — Prisma commit ngay mỗi lệnh nên luôn trả 1.
   * Giữ API để code migrate từ .NET gọi `await uow.saveChangesAsync()` sau nhiều thao tác.
   */
  async saveChanges(): Promise<number> {
    return this.saveChangesAsync();
  }

  /** Alias async của `saveChanges` */
  async saveChangesAsync(): Promise<number> {
    return 1;
  }

  /**
   * Chạy logic trong transaction Prisma — commit/rollback tự động.
   * Callback nhận `IUnitOfWork` mới bọc `TransactionClient` — mọi thao tác trong callback cùng transaction.
   *
   * @example
   * await uow.executeInTransaction(async (txUow) => {
   *   await txUow.sysRole.update(...);
   *   await txUow.sysUserRole.updateMany(...);
   * });
   */
  async executeInTransaction<T>(work: (uow: IUnitOfWork) => Promise<T>): Promise<T> {
    if (this.client !== this.prisma) {
      return work(this);
    }
    return this.prisma.$transaction((tx) =>
      work(new UnitOfWork(this.prisma, this.sp, tx)),
    );
  }

  // --- Stored procedure (ủy quyền cho StoredProcedureService) ---

  /** Xem `StoredProcedureService.executeStoreProcedure` */
  executeStoreProcedure(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<Record<string, unknown>[]> {
    return this.sp.executeStoreProcedure(storeProcedure, params);
  }

  /** Xem `StoredProcedureService.executeStoreProcedureTyped` */
  executeStoreProcedureTyped<T extends Record<string, unknown>>(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<T[]> {
    return this.sp.executeStoreProcedureTyped<T>(storeProcedure, params);
  }

  /** Xem `StoredProcedureService.executeStoreProcedureGetMultiTables` */
  executeStoreProcedureGetMultiTables(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<Record<string, unknown>[][]> {
    return this.sp.executeStoreProcedureGetMultiTables(storeProcedure, params);
  }

  /** Xem `StoredProcedureService.queryMultiple` */
  queryMultiple<T extends Record<string, unknown>>(
    storeProcedure: string,
    param: Record<string, unknown>,
  ): Promise<T[]> {
    return this.sp.queryMultiple<T>(storeProcedure, param);
  }

  /** Xem `StoredProcedureService.executeScalarFunction` */
  executeScalarFunction<T>(
    functionName: string,
    data: Record<string, unknown>,
  ): Promise<T> {
    return this.sp.executeScalarFunction<T>(functionName, data);
  }

  /** Xem `StoredProcedureService.executeReaderFunction` */
  executeReaderFunction<T extends Record<string, unknown>>(
    functionName: string,
    data: Record<string, unknown>,
  ): Promise<T[]> {
    return this.sp.executeReaderFunction<T>(functionName, data);
  }
}
