import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as sql from 'mssql';
import { DEFAULT_COMMAND_TIMEOUT } from '../../../shared/constants/db.constant';
import { mapRowsToList } from './sp-result-mapper';
import { SqlParameterInput, SpParams } from './stored-procedure.types';

/**
 * Dịch vụ gọi Stored Procedure / Scalar Function trực tiếp qua driver `mssql`.
 * Tương đương phần SP trong `Common.UnitOfWork.UnitOfWork` (.NET).
 *
 * Prisma dùng cho CRUD bảng; lớp này dùng khi logic nằm trong SP/SQL function trên SQL Server.
 */
@Injectable()
export class StoredProcedureService implements OnModuleDestroy {
  /** Pool kết nối tái sử dụng — tránh mở/đóng connection mỗi lần gọi SP */
  private pool: sql.ConnectionPool | null = null;
  private poolPromise: Promise<sql.ConnectionPool> | null = null;

  constructor(private readonly config: ConfigService) {}

  /**
   * Hook NestJS: đóng pool khi ứng dụng tắt để giải phóng kết nối DB.
   */
  async onModuleDestroy() {
    if (this.pool?.connected) {
      await this.pool.close();
    }
  }

  /**
   * Lấy (hoặc khởi tạo) connection pool từ `DATABASE_URL` trong cấu hình.
   * Lần đầu gọi sẽ `connect()`; các lần sau dùng lại pool đã kết nối.
   *
   * @throws Error nếu chưa cấu hình `database.connectionString`
   */
  private async getPool(): Promise<sql.ConnectionPool> {
    if (this.pool?.connected) return this.pool;
    if (!this.poolPromise) {
      const connectionString = this.config.get<string>('database.connectionString');
      if (!connectionString) {
        throw new Error('DATABASE_URL is not configured');
      }
      this.pool = new sql.ConnectionPool(connectionString);
      this.poolPromise = this.pool.connect();
    }
    await this.poolPromise;
    return this.pool!;
  }

  /**
   * Gắn tham số vào `sql.Request` trước khi execute.
   *
   * Hỗ trợ hai kiểu giống .NET:
   * - Mảng `SqlParameterInput[]` (có thể khai báo `direction: 'output'`, kiểu SQL)
   * - Object `SpParams` — key là tên tham số (có/không prefix `@`)
   *
   * Giá trị `null`/`undefined` được truyền xuống SQL dưới dạng NULL.
   */
  private applyParams(request: sql.Request, params: SpParams | SqlParameterInput[]) {
    if (Array.isArray(params)) {
      for (const p of params) {
        const name = p.name.replace(/^@/, '');
        if (p.direction === 'output') {
          request.output(name, p.type as sql.ISqlType, p.value);
        } else if (p.type) {
          request.input(name, p.type, p.value ?? null);
        } else {
          request.input(name, p.value ?? null);
        }
      }
      return;
    }
    for (const [key, value] of Object.entries(params)) {
      request.input(key.replace(/^@/, ''), value ?? null);
    }
  }

  /**
   * Gọi stored procedure, trả về **một** result set dạng mảng object.
   * Tương đương .NET: `ExecuteStoreProcedure` → `DataTable` / danh sách dòng thô.
   *
   * @param storeProcedure Tên SP (vd: `USP_GetUsers`)
   * @param params Tham số đầu vào
   * @returns Mỗi phần tử là một dòng kết quả `{ TênCột: giá trị }`
   */
  async executeStoreProcedure(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<Record<string, unknown>[]> {
    const pool = await this.getPool();
    const request = pool.request();
    (request as sql.Request & { timeout?: number }).timeout = DEFAULT_COMMAND_TIMEOUT;
    this.applyParams(request, params);
    const result = await request.execute(storeProcedure);
    return (result.recordset ?? []) as Record<string, unknown>[];
  }

  /**
   * Giống `executeStoreProcedure` nhưng map từng dòng sang kiểu T (class/interface).
   * Tương đương .NET: `ExecuteStoreProcedure<T>`.
   *
   * @example
   * const users = await sp.executeStoreProcedureTyped<{ Id: string; Name: string }>(
   *   'USP_ListUsers', { PageIndex: 1, PageSize: 20 },
   * );
   */
  async executeStoreProcedureTyped<T extends Record<string, unknown>>(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<T[]> {
    const rows = await this.executeStoreProcedure(storeProcedure, params);
    return mapRowsToList<T>(rows);
  }

  /**
   * Gọi SP trả về **nhiều** bảng (nhiều result set).
   * Tương đương .NET: `ExecuteStoreProcedureGetMultiTables` → `DataSet`.
   *
   * @returns Mảng các bảng — `result[0]` là bảng đầu, `result[1]` là bảng thứ hai, ...
   */
  async executeStoreProcedureGetMultiTables(
    storeProcedure: string,
    params: SpParams | SqlParameterInput[],
  ): Promise<Record<string, unknown>[][]> {
    const pool = await this.getPool();
    const request = pool.request();
    (request as sql.Request & { timeout?: number }).timeout = DEFAULT_COMMAND_TIMEOUT;
    this.applyParams(request, params);
    const result = await request.execute(storeProcedure);
    const sets: Record<string, unknown>[][] = [];
    const recordsets = result.recordsets;
    if (Array.isArray(recordsets)) {
      for (const rs of recordsets) {
        sets.push(rs as Record<string, unknown>[]);
      }
    } else if (recordsets && typeof recordsets === 'object') {
      for (const rs of Object.values(recordsets)) {
        sets.push(rs as Record<string, unknown>[]);
      }
    } else if (result.recordset) {
      sets.push(result.recordset as Record<string, unknown>[]);
    }
    return sets;
  }

  /**
   * Gọi SP với tham số dạng object động (ExpandoObject bên .NET).
   * Hiện tại delegate sang `executeStoreProcedureTyped` — đủ cho hầu hết SP có tham số named.
   */
  async queryMultiple<T extends Record<string, unknown>>(
    storeProcedure: string,
    param: Record<string, unknown>,
  ): Promise<T[]> {
    return this.executeStoreProcedureTyped<T>(storeProcedure, param);
  }

  /**
   * Gọi **scalar function** trong SQL Server (trả về một giá trị).
   * Tương đương .NET: `ExecuteScalarFunction<T>`.
   *
   * Sinh câu: `SELECT dbo.{functionName}(@param1, @param2) AS value`
   *
   * @param functionName Tên function (có thể có prefix `dbo.`)
   * @param data Map tên tham số → giá trị
   */
  async executeScalarFunction<T>(
    functionName: string,
    data: Record<string, unknown>,
  ): Promise<T> {
    const fn = functionName.replace(/^dbo\./i, '');
    const paramNames = Object.keys(data).map((k) => `@${k.replace(/^@/, '')}`);
    const pool = await this.getPool();
    const request = pool.request();
    (request as sql.Request & { timeout?: number }).timeout = DEFAULT_COMMAND_TIMEOUT;
    for (const [key, value] of Object.entries(data)) {
      request.input(key.replace(/^@/, ''), value);
    }
    const sqlText = `SELECT dbo.${fn}(${paramNames.join(', ')}) AS value`;
    const result = await request.query(sqlText);
    const row = result.recordset?.[0] as { value: T } | undefined;
    return row?.value as T;
  }

  /**
   * Gọi **table-valued / inline function** trả về nhiều dòng.
   * Tương đương .NET: `ExecuteReaderFunction<T>`.
   *
   * Sinh câu: `SELECT * FROM dbo.{functionName}(@param1, @param2)`
   */
  async executeReaderFunction<T extends Record<string, unknown>>(
    functionName: string,
    data: Record<string, unknown>,
  ): Promise<T[]> {
    const fn = functionName.replace(/^dbo\./i, '');
    const paramNames = Object.keys(data).map((k) => `@${k.replace(/^@/, '')}`);
    const pool = await this.getPool();
    const request = pool.request();
    (request as sql.Request & { timeout?: number }).timeout = DEFAULT_COMMAND_TIMEOUT;
    for (const [key, value] of Object.entries(data)) {
      request.input(key.replace(/^@/, ''), value);
    }
    const sqlText = `SELECT * FROM dbo.${fn}(${paramNames.join(', ')})`;
    const result = await request.query(sqlText);
    return mapRowsToList<T>(result.recordset as Record<string, unknown>[]);
  }
}
