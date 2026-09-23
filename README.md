# NestApiTemplate (v2 — chuẩn thống nhất với .NET)

Template NestJS dùng chung cho các dự án backend Node. Bản v2 theo **cùng chuẩn** với template .NET `Projects/Backend_Api_Template`:
cùng thiết kế DB (bảng `Sys_*`, cột, index), cùng API (route, JSON, ProblemDetails), cùng quy tắc phân quyền và log API —
FE và DB dùng chung được cho cả hai stack.

- 📐 **Luật bắt buộc:** [RULES.md](RULES.md) (cùng số mục với RULES.md của .NET)
- 📘 **Giải thích chi tiết:** `Roadmap/projects/00-Chuan-Backend-DotNet.md`
- 🗃️ **Template cũ (v1)** nằm trên nhánh `v1-legacy` (TypeORM, device, Azure Blob, OneSignal…).

## Có sẵn gì

| Nhóm | Nội dung |
|---|---|
| Kiến trúc | `domain / persistence / application / infrastructure / api` · NestJS 11 · `@nestjs/cqrs` (Command/Query + Handler) · `class-validator` + ValidationPipe toàn cục |
| Dữ liệu | Prisma 7 + SQL Server · `IUnitOfWork` (`repository('sysRole')`, `executeInTransaction`, `executeStoredProcedureGetMultiTables` + `toSimpleRead().tryRead<T>()`) · **audit + xóa mềm tự động** (Prisma extension) · Prisma migrations · kết nối **Windows Authentication** (ODBC) hoặc SQL login (TCP) |
| Auth | JWT HS256 (15') chỉ chứa `sub/email/name` · refresh token rotation + phát hiện dùng lại · quên/đặt lại mật khẩu (token SHA-256) · rate limit `auth/*` (@nestjs/throttler) · mật khẩu PBKDF2 **tương thích ASP.NET Core Identity** |
| Phân quyền | 6 bảng `Sys_Account, Sys_Role, Sys_Activity, Sys_UserRole, Sys_RoleActivity, Sys_UserActivity` · theo role **và** theo từng tài khoản (C/R/U/D) · `@HasPermission` · cache có invalidate · API quản trị đầy đủ |
| Log & debug | nestjs-pino (JSON, `traceId` + `userId` mỗi dòng) · **log API request/response vào `Sys_LogApi`** (hàng đợi + ghi theo lô 2s, che mật khẩu/token, cắt body, dọn theo `retentionDays`, tra theo `traceId`) · `LoggingHttpClient` cho lời gọi ra ngoài |
| Lỗi | RFC 9457 ProblemDetails (`application/problem+json`, `traceId`, `errors` key camelCase) |
| Khác | Swagger `/swagger` (JWT) · `/health` · CORS theo config · JSON camelCase, enum string, ngày UTC có `Z` |
| Test | Jest unit (`InMemoryUnitOfWork` chạy qua cùng audit/soft-delete logic) · e2e supertest trên SQL Server thật (DB tạo + xóa mỗi lần chạy) |

## Cấu trúc

```text
prisma/
  schema.prisma                 # Sys_* (giống hệt .NET), index unique có filter [IsDeleted] = 0
  migrations/                   # Prisma migrations (migration.sql)
  generators/model-metadata.js  # sinh src/generated/model-metadata.ts cho audit/soft-delete extension
src/
  domain/                       # TS thuần: constants (ConstActivity, ConstRole, ConstMessage...), enums, errors, *.rules.ts, Clock
  persistence/                  # PrismaService, extensions (audit + soft delete), adapter SQL Server, migration runner
  application/
    common/                     # interfaces (IUnitOfWork, ICurrentUser, IPermissionService...), exceptions, models (PagedQuery/PagedResult, DataSet), security
    features/v1/<feature>/      # commands/ queries/ dtos/ services/ + index.ts
  infrastructure/               # unit-of-work, security (JWT, hasher, PermissionService), logging (queue/writer/cleanup/sanitizer, http client), seed, storage, email, health
  api/                          # controllers/v1, guards (JwtAuthGuard, PermissionGuard), decorators (@HasPermission, @Public, @CurrentUser), filters (ProblemDetails), middleware (API logging), pipes, configure-app.ts
  config/                       # cấu hình có kiểu (≈ IOptions): app, database, jwt, apiLogging, security
  main.ts, app.module.ts
scripts/                        # migrate-deploy.ts, seed.ts
test/unit, test/e2e
```

## Tạo dự án mới từ template

1. Copy repo (clone rồi xóa `.git`, hoặc tải ZIP).
2. Đổi tên: `package.json` → `name`; `ConstActivity.applicationName`; `API_LOGGING_MODULE`, `JWT_ISSUER/AUDIENCE`, tên DB trong `.env.example`; tiêu đề Swagger trong `src/api/configure-app.ts`.
3. Xóa `prisma/migrations/*` (giữ `migration_lock.toml`) và tạo lại migration đầu tiên (mục **Migration**).
4. `cp .env.example .env`, sửa `DATABASE_URL`, `SEED_ADMIN_*`, `JWT_KEY`.
5. Viết nghiệp vụ theo mục **"Thêm một feature mới"** trong [RULES.md](RULES.md).

## Chạy

Yêu cầu: Node ≥ 20 (đã thử Node 24), SQL Server. Với Windows Authentication cần **ODBC Driver 17/18 for SQL Server** (driver `msnodesqlv8` là optionalDependency, có sẵn bản build Windows/Linux x64).

```bash
npm install
cp .env.example .env
npm run start:dev          # hoặc: npm run build && npm run start:prod
```

Swagger: http://localhost:3000/swagger. Môi trường development (`DATABASE_MIGRATE_ON_STARTUP` / `DATABASE_SEED_ON_STARTUP` = true) tự **tạo DB + áp migration + seed**: activity, role Admin/User, tài khoản `admin@local.dev` / `Admin@123`. Production: tắt hai biến đó, chạy migration trong pipeline CD.

### Kết nối database

`DATABASE_URL` nhận 2 dạng (xem `src/persistence/connection-string.ts`):

| Dạng | Ví dụ | Driver |
|---|---|---|
| ODBC — **Windows Authentication** (máy dev, giống `Trusted_Connection=True` của .NET) | `Driver={ODBC Driver 18 for SQL Server};Server=.\MSSQLSERVER01;Database=NestApiTemplateDb;Trusted_Connection=yes;TrustServerCertificate=yes` | `mssql/msnodesqlv8` |
| Prisma/JDBC — TCP + SQL login (server, Docker, CI) | `sqlserver://localhost:1433;database=NestApiTemplateDb;user=sa;password=...;trustServerCertificate=true` | `tedious` (`@prisma/adapter-mssql`) |

Cả hai đều chạy qua `@prisma/adapter-mssql` chính thức (`SqlServerAdapterFactory` chỉ thay pool khi là ODBC).

### Migration

- **Áp migration:** `npm run db:migrate:deploy` — tạo DB nếu chưa có, áp `prisma/migrations/*/migration.sql`, ghi `_prisma_migrations` đúng định dạng Prisma (tương đương `prisma migrate deploy`, chạy được với Windows auth). Với chuỗi `sqlserver://` có thể dùng thẳng `npx prisma migrate deploy`.
- **Tạo migration mới** (sau khi sửa `schema.prisma`):
  - Có SQL Server qua TCP + SQL login (Docker, server dev): đặt `PRISMA_MIGRATE_URL` (và `PRISMA_SHADOW_DATABASE_URL`) rồi `npx prisma migrate dev --name <ten>`.
  - Chỉ có Windows auth (Prisma CLI không hỗ trợ): sinh SQL bằng diff giữa schema cũ và mới, rồi áp bằng runner:
    ```bash
    git show HEAD:prisma/schema.prisma > .schema.old.prisma
    mkdir prisma/migrations/<yyyyMMddHHmmss>_<ten>
    npx prisma migrate diff --from-schema .schema.old.prisma --to-schema prisma/schema.prisma --script -o prisma/migrations/<yyyyMMddHHmmss>_<ten>/migration.sql
    npm run db:migrate:deploy
    ```
- `npm run db:seed` — seed lại (idempotent).

## Test

```bash
npm test                   # unit (không cần DB)
npm run test:e2e           # e2e: tạo DB NestApiTemplateTest_<timestamp> trên server của DATABASE_URL (hoặc TEST_DATABASE_URL), áp migration, chạy, rồi xóa DB
npm run lint
```

## API có sẵn

```text
POST /api/v1/auth/register | login | refresh           → AuthResponse { accessToken, refreshToken, accessTokenExpiresAt, user }
POST /api/v1/auth/logout | forgot-password | reset-password  → 204
GET  /api/v1/auth/me                                   → CurrentUserDto { id, email, fullName, isAdmin, roles, permissions: [{code,c,r,u,d}] }
GET  /api/v1/activities                                [ROLE:R | USER:R]
GET  /api/v1/roles                                     [ROLE:R | USER:R]
POST /api/v1/roles                                     [ROLE:C] → 201 + Location
GET|PUT|DELETE /api/v1/roles/{id}                      [ROLE:R/U/D] (DELETE → 204)
GET  /api/v1/users?search=&roleId=&page=&pageSize=     [USER:R] → { items, totalCount, page, pageSize }
PATCH /api/v1/users/{id}          { isActive }         [USER:U]
PUT  /api/v1/users/{id}/roles     { roleIds: [] }      [USER:U]
GET|PUT /api/v1/users/{id}/permissions                 [USER:R/U] (quyền riêng từng tài khoản)
GET  /api/v1/api-logs?traceId=&userId=&url=&method=&statusCode=&from=&to=&page=&pageSize=   [API_LOG:R]
GET  /api/v1/api-logs/{id}                             [API_LOG:R] (có request/response đã che field nhạy cảm)
GET  /health                                           → text/plain Healthy
```

Lỗi luôn là `application/problem+json`:

```json
{ "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1", "title": "Dữ liệu không hợp lệ", "status": 400,
  "detail": "Dữ liệu không hợp lệ.", "instance": "/api/v1/auth/register",
  "traceId": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00",
  "errors": { "email": ["email must be an email"], "password": ["Mật khẩu tối thiểu 8 ký tự."] } }
```

Debug: lấy `traceId` → `GET /api/v1/api-logs?traceId=...` → xem request/response → tìm `traceId` trong log ứng dụng.

## Audit + xóa mềm hoạt động thế nào

`src/persistence/extensions/audit-soft-delete.extension.ts` (≈ `AuditSaveChangesInterceptor` + global query filter của EF):

- `create` / `createMany` / nested create: điền `CreatedDate` (UTC từ `Clock`), `CreatedById`, `CreatedName` từ user của request (nestjs-cls, JwtAuthGuard gán) nếu chưa có.
- `update` / `updateMany` / `upsert` / nested update: luôn ghi `UpdatedDate`, `UpdatedById`, `Updater`.
- `delete` / `deleteMany` (kể cả nested) trên model có `IsDeleted` → `update` `IsDeleted = true` + `Updated*`.
- `find*` / `count` / `aggregate` / `groupBy` / `update*`: tự thêm `isDeleted: false`, kể cả relation filter (`some/every/none/is`) và relation to-many trong `include` / `select` / `_count`. Ghi rõ `isDeleted` trong `where` để đọc bản ghi đã xóa (≈ `IgnoreQueryFilters`).
- Model nào có cột BaseEntity / relation nào là list được lấy từ `src/generated/model-metadata.ts` (sinh bởi generator nhỏ khi `prisma generate`).
- Không áp dụng cho `$queryRaw` / stored procedure.
