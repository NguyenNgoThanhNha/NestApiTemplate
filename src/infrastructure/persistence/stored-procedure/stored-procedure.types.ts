import * as sql from 'mssql';

/** Mirrors Microsoft.Data.SqlClient.SqlParameter */
export interface SqlParameterInput {
  name: string;
  value: unknown;
  type?: sql.ISqlTypeFactoryWithNoParams | sql.ISqlTypeWithLength | sql.ISqlTypeWithScale;
  direction?: 'input' | 'output';
}

export type SpParams = Record<string, unknown>;
