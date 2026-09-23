import { PrismaMssql } from '@prisma/adapter-mssql';
import type { SqlDriverAdapter, SqlDriverAdapterFactory } from '@prisma/driver-adapter-utils';
import type { ConnectionPool, config as MssqlConfig } from 'mssql';
import { connectionStringKind } from './connection-string';

type AdapterWithDriver = SqlDriverAdapter & { underlyingDriver(): ConnectionPool };

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call,
   @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-require-imports
   -- glue với thư viện JS không có kiểu (mssql / msnodesqlv8) */
type AnyCtor = new (...args: any[]) => any;
interface MssqlModule {
  ConnectionPool: AnyCtor;
  Transaction: AnyCtor;
  Request: AnyCtor;
}
interface MssqlDatatypes {
  TYPES: Record<string, unknown>;
  DECLARATIONS: Record<string, unknown>;
}

const PRISMA_PARAM = /^P\d+$/;
let odbcPoolClass: AnyCtor | undefined;

/**
 * Lớp ConnectionPool của driver ODBC (`mssql/msnodesqlv8`, hỗ trợ Windows Authentication + shared memory),
 * vá 2 điểm để chạy được với `@prisma/adapter-mssql`:
 *
 * 1. `mssql/msnodesqlv8` khai báo tham số dạng `declare @P1 ...; set @P1 = ?` còn driver ODBC tự đặt tên tham
 *    số `?` là `@P1, @P2...` → trùng tên tham số `P1..Pn` Prisma sinh ra. Request dưới đổi thành `@__P1...`.
 * 2. ODBC trả kiểu cột IDENTITY dạng `bigint identity` / `int identity` — `mssql` không map được nên Prisma báo
 *    "Failed to deserialize column of type 'N/A'". Đăng ký alias về kiểu gốc.
 */
function loadOdbcPoolClass(): AnyCtor {
  if (odbcPoolClass) return odbcPoolClass;

  // Nạp lười: chỉ cần driver ODBC (optionalDependency, Windows / Linux x64) khi dùng chuỗi kết nối ODBC.
  const odbc = require('mssql/msnodesqlv8') as MssqlModule;
  registerIdentityColumnTypes(require('mssql/lib/datatypes') as MssqlDatatypes);

  class PrismaSafeRequest extends odbc.Request {
    _query(command: string, callback: (...args: unknown[]) => void) {
      const params = this.parameters as Record<string, { name: string }>;
      if (Object.keys(params).some((name) => PRISMA_PARAM.test(name))) {
        const renamed: Record<string, unknown> = {};
        for (const [name, param] of Object.entries(params)) {
          if (PRISMA_PARAM.test(name)) renamed[`__${name}`] = { ...param, name: `__${name}` };
          else renamed[name] = param;
        }
        this.parameters = renamed;
        command = command.replace(/@P(\d+)\b/g, '@__P$1');
      }
      return super._query(command, callback);
    }
  }

  class PrismaSafeTransaction extends odbc.Transaction {
    request(...args: unknown[]) {
      return new PrismaSafeRequest(this, ...args);
    }
  }

  class PrismaSafeConnectionPool extends odbc.ConnectionPool {
    request(...args: unknown[]) {
      return new PrismaSafeRequest(this, ...args);
    }

    transaction(...args: unknown[]) {
      return new PrismaSafeTransaction(this, ...args);
    }
  }

  odbcPoolClass = PrismaSafeConnectionPool;
  return odbcPoolClass;
}

function registerIdentityColumnTypes({ TYPES, DECLARATIONS }: MssqlDatatypes): void {
  const aliases: Record<string, string> = {
    'bigint identity': 'BigInt',
    'int identity': 'Int',
    'smallint identity': 'SmallInt',
    'tinyint identity': 'TinyInt',
    'numeric() identity': 'Numeric',
    'decimal() identity': 'Decimal',
    'numeric identity': 'Numeric',
    'decimal identity': 'Decimal',
  };
  for (const [sqlType, typeName] of Object.entries(aliases)) DECLARATIONS[sqlType] ??= TYPES[typeName];
}

/**
 * Chạy `inner.connect()` của adapter Prisma chính thức nhưng để nó tạo pool ODBC: `PrismaMssql.connect()`
 * gọi `new mssql.ConnectionPool(config)` ĐỒNG BỘ trước lần `await` đầu tiên, nên chỉ cần thay tạm
 * `mssql.ConnectionPool` trong đoạn đồng bộ đó (không có khoảng hở cho code khác chen vào).
 */
function connectWithOdbcPool(inner: SqlDriverAdapterFactory): Promise<SqlDriverAdapter> {
  const mssql = require('mssql') as MssqlModule;
  const original = mssql.ConnectionPool;
  mssql.ConnectionPool = loadOdbcPoolClass();
  try {
    return inner.connect();
  } finally {
    mssql.ConnectionPool = original;
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call,
   @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-require-imports */

/**
 * Factory adapter SQL Server cho Prisma 7, tự chọn driver theo dạng connection string (xem connection-string.ts):
 * - `sqlserver://...` → `@prisma/adapter-mssql` nguyên bản (tedious, TCP + SQL login / Azure AD).
 * - chuỗi ODBC (`Driver=...;Trusted_Connection=yes`) → cùng adapter đó nhưng pool là driver ODBC (Windows auth).
 *
 * Giữ lại `ConnectionPool` để helper stored procedure dùng chung pool với Prisma
 * (giống `ExecuteStoreProcedureGetMultiTables` dùng connection của DbContext).
 */
export class SqlServerAdapterFactory implements SqlDriverAdapterFactory {
  readonly provider = 'sqlserver' as const;
  readonly adapterName: string;
  private readonly inner: SqlDriverAdapterFactory;
  private readonly odbc: boolean;
  private adapter?: AdapterWithDriver;

  constructor(connectionString: string) {
    this.odbc = connectionStringKind(connectionString) === 'odbc';
    this.inner = this.odbc
      ? new PrismaMssql({ connectionString, server: 'localhost' } as MssqlConfig)
      : new PrismaMssql(connectionString);
    this.adapterName = this.inner.adapterName;
  }

  async connect(): Promise<SqlDriverAdapter> {
    this.adapter = (await (this.odbc ? connectWithOdbcPool(this.inner) : this.inner.connect())) as AdapterWithDriver;
    return this.adapter;
  }

  /** Pool `mssql` của Prisma (chỉ có sau khi Prisma đã kết nối). */
  get pool(): ConnectionPool | undefined {
    return this.adapter?.underlyingDriver();
  }
}
