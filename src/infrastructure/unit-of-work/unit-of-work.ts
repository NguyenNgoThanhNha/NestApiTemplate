import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { IUnitOfWork, StoredProcedureParams } from '../../application/common/interfaces/unit-of-work.interface';
import { DataSet, type DataRow } from '../../application/common/models/data-set';
import { PrismaService } from '../../persistence/prisma.service';
import type { ModelKey, TransactionClient } from '../../persistence/prisma.types';
import { CLS_TX, type AppClsStore } from '../../persistence/request-context';

const TRANSACTION_TIMEOUT_MS = 30_000;
const STORED_PROCEDURE_NAME = /^(\[[^\]]+\]|\w+)(\.(\[[^\]]+\]|\w+)){0,2}$/;

/**
 * UnitOfWork (chuẩn BE §5) trên Prisma. Singleton, trạng thái transaction nằm trong CLS của request
 * (≈ Scoped UnitOfWork + DbContext của .NET) nên không cần request-scoped provider.
 */
@Injectable()
export class UnitOfWork extends IUnitOfWork {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService<AppClsStore>,
  ) {
    super();
  }

  get db(): TransactionClient {
    const tx = this.cls.isActive() ? this.cls.get(CLS_TX) : undefined;
    return tx ?? this.prisma.client;
  }

  repository<K extends ModelKey>(model: K): TransactionClient[K] {
    return this.db[model];
  }

  async executeInTransaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.cls.isActive() && this.cls.get(CLS_TX)) return work(); // lồng nhau → dùng lại transaction ngoài

    const run = () =>
      this.prisma.client.$transaction(
        async (tx) => {
          this.cls.set(CLS_TX, tx);
          try {
            return await work();
          } finally {
            this.cls.set(CLS_TX, undefined);
          }
        },
        { timeout: TRANSACTION_TIMEOUT_MS, maxWait: TRANSACTION_TIMEOUT_MS },
      );

    // Context con: transaction không rò ra ngoài callback (kể cả khi có tác vụ song song trong cùng request).
    return this.cls.isActive() ? this.cls.run({ ifNested: 'inherit' }, run) : this.cls.run(run);
  }

  /**
   * ≈ `ExecuteStoreProcedureGetMultiTables` (.NET): dùng chung pool với Prisma, tham số key có tiền tố '@'.
   * Lưu ý: chạy NGOÀI transaction Prisma hiện tại (Prisma không lộ transaction của driver) — dùng cho
   * báo cáo / truy vấn đọc (RULES.md §3.7).
   */
  async executeStoredProcedureGetMultiTables(
    storedProcedure: string,
    params: StoredProcedureParams = {},
  ): Promise<DataSet> {
    if (!STORED_PROCEDURE_NAME.test(storedProcedure.trim())) {
      throw new Error(`Tên stored procedure không hợp lệ: '${storedProcedure}' (dạng [dbo].[usp_X])`);
    }
    const pool = await this.prisma.getPool();
    const request = pool.request();
    for (const [key, value] of Object.entries(params)) {
      request.input(key.replace(/^@/, ''), value ?? null);
    }
    const result = await request.execute(storedProcedure.trim());
    const sets = result.recordsets as unknown as DataRow[][] | Record<string, DataRow[]>;
    const tables = Array.isArray(sets) ? sets : Object.values(sets ?? {});
    return new DataSet(tables.map((t) => [...t]));
  }
}
