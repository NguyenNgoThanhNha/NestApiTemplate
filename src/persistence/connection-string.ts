/**
 * Hai dạng connection string được hỗ trợ:
 *
 * 1. Prisma / JDBC (driver `tedious`, TCP + SQL login hoặc Azure AD) — dùng được cho cả Prisma CLI:
 *    `sqlserver://localhost:1433;database=NestApiTemplateDb;user=sa;password=...;trustServerCertificate=true`
 *
 * 2. ODBC (driver `msnodesqlv8`, Windows) — hỗ trợ **Windows Authentication** + shared memory / named pipes,
 *    tương đương `Trusted_Connection=True` của template .NET:
 *    `Driver={ODBC Driver 18 for SQL Server};Server=.\MSSQLSERVER01;Database=NestApiTemplateDb;Trusted_Connection=yes;TrustServerCertificate=yes`
 */
export type ConnectionStringKind = 'prisma' | 'odbc';

export function connectionStringKind(connectionString: string): ConnectionStringKind {
  return /^sqlserver:\/\//i.test(connectionString.trim()) ? 'prisma' : 'odbc';
}

const DATABASE_KEY = /(^|;)\s*(database|initial catalog)\s*=\s*(\{[^}]*\}|[^;]*)/i;

/** Tên database trong connection string (undefined nếu không khai báo). */
export function getDatabaseName(connectionString: string): string | undefined {
  const match = DATABASE_KEY.exec(connectionString);
  if (!match) return undefined;
  const raw = match[3].trim();
  return raw.startsWith('{') && raw.endsWith('}') ? raw.slice(1, -1) : raw;
}

/** Trả về connection string trỏ tới database khác (thêm key nếu chưa có). Dùng cho test / tạo DB. */
export function withDatabase(connectionString: string, database: string): string {
  const key = connectionStringKind(connectionString) === 'prisma' ? 'database' : 'Database';
  if (DATABASE_KEY.test(connectionString)) {
    return connectionString.replace(DATABASE_KEY, (_m, sep: string) => `${sep}${key}=${database}`);
  }
  const trimmed = connectionString.replace(/;\s*$/, '');
  return `${trimmed};${key}=${database}`;
}
