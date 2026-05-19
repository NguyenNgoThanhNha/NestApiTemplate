# Nest API Template

Template REST API xây dựng bằng **NestJS 10**, port từ **ServerApiTemplate** (.NET). Dự án dùng **Prisma** kết nối **SQL Server**, pattern **Unit of Work**, JWT auth, Swagger và upload file lên **Azure Blob Storage**.

## Yêu cầu

| Thành phần | Phiên bản / ghi chú |
|------------|---------------------|
| Node.js | 18 trở lên |
| npm | 9+ (hoặc tương đương) |
| SQL Server | Schema bảng `Template_Sys_*` (dùng chung với template .NET) |
| Azure Blob | Tùy chọn — chỉ cần khi dùng upload file |

## Cài đặt

```bash
# Clone / mở thư mục dự án
cd nest-api-template

# Sao chép biến môi trường
cp .env.example .env

# Chỉnh .env: DATABASE_URL, JWT_KEY, Azure Blob (nếu upload)
npm install

# Sinh Prisma Client (bắt buộc trước khi chạy)
npm run prisma:generate
```

> Dự án dùng **Prisma 7**. Connection string đặt trong `.env` và [`prisma.config.ts`](prisma.config.ts) (không còn `url` trong `schema.prisma`). Runtime dùng `@prisma/adapter-mssql`.

## Chạy dự án

| Lệnh | Mô tả |
|------|--------|
| `npm run start:dev` | Chạy development (watch mode) |
| `npm run start` | Chạy một lần (không watch) |
| `npm run start:debug` | Chạy kèm Node inspector |
| `npm run build` | Build ra thư mục `dist/` |
| `npm run start:prod` | Chạy bản build: `node dist/main` |

Sau khi chạy thành công:

- **API:** `http://localhost:3000` (port lấy từ `PORT` trong `.env`)
- **Swagger UI:** `http://localhost:3000/swagger`

### Kiểm thử & chất lượng code

```bash
npm run test          # Unit test (Jest)
npm run test:watch    # Unit test watch mode
npm run test:cov      # Coverage
npm run test:e2e      # E2E test
npm run lint          # ESLint
npm run format        # Prettier
```

## Biến môi trường

File mẫu: [`.env.example`](.env.example). Cấu hình được map trong [`src/config/configuration.ts`](src/config/configuration.ts).

| Biến | Mô tả |
|------|--------|
| `PORT` | Cổng HTTP (mặc định `3000`) |
| `JWT_ISSUER` | Issuer JWT |
| `JWT_AUDIENCE` | Audience JWT |
| `JWT_KEY` | Secret ký JWT |
| `DATABASE_URL` | Connection string SQL Server cho Prisma |
| `SMS_TOKEN`, `SMS_SERVICE_URL` | SMS / OTP (stub) |
| `ENABLE_MICROSOFT_CHECK_JWT` | Bật kiểm tra JWT Microsoft (`true` / `false`) |
| `AZURE_BLOB_CONNECTION` | Connection string Azure Storage |
| `AZURE_BLOB_CONTAINER_NAME` | Tên container |
| `AZURE_BLOB_ROOT_FOLDER` | Thư mục gốc upload (mặc định `uploads`) |
| `MS_REDIRECT_URI` | Redirect URI OAuth Microsoft |
| `MS_GRAPH_CLIENT_ID`, `MS_GRAPH_TENANT_ID`, `MS_GRAPH_CLIENT_SECRET`, `MS_GRAPH_SCOPE` | Microsoft Graph |

**Ví dụ `DATABASE_URL` (Prisma 7 / JDBC):**

```
DATABASE_URL="sqlserver://localhost:1433;database=ApiTemplate;user=sa;password=YourPassword;encrypt=true;trustServerCertificate=true"
```

Không dùng chuỗi ADO kiểu `Server=...;Database=...` — phải đổi sang định dạng `sqlserver://` ở trên.

## Cấu trúc thư mục

```
nest-api-template/
├── prisma.config.ts           # URL DB cho CLI (migrate, generate, studio)
├── prisma/
│   └── schema.prisma          # Model Prisma ↔ bảng Template_Sys_*
│   # Client sinh ra: src/generated/prisma/
├── src/
│   ├── main.ts                # Bootstrap: CORS, pipes, guards, Swagger
│   ├── app.module.ts          # Root module
│   ├── config/
│   │   └── configuration.ts   # Map biến môi trường → ConfigService
│   ├── infrastructure/        # Tầng hạ tầng (DB, UoW)
│   │   ├── infrastructure.module.ts
│   │   ├── prisma/
│   │   │   └── prisma.service.ts
│   │   └── persistence/
│   │       ├── persistence.module.ts
│   │       └── unit-of-work/
│   │           ├── unit-of-work.interface.ts
│   │           └── unit-of-work.service.ts
│   ├── modules/               # Feature modules (đang dùng)
│   │   ├── auth/              # JWT, Passport strategy, AuthService
│   │   ├── users/             # UserController + UsersService
│   │   ├── permission/        # RBAC: role, activity, mapping
│   │   └── file/              # Upload Azure Blob
│   └── shared/                # Cross-cutting (decorators, filters, utils)
│       ├── constants/
│       ├── decorators/        # @Public(), @CurrentUser()
│       ├── exceptions/
│       ├── filters/           # HttpExceptionFilter
│       ├── interceptors/      # ResponseInterceptor (envelope API)
│       ├── models/
│       └── utils/
├── test/                      # E2E tests
├── .env.example
├── nest-cli.json
├── package.json
└── tsconfig.json
```

> **Lưu ý:** Trong `src/` còn các thư mục cũ (`auth/`, `users/`, `permission/`, `common/`, `database/`) từ phiên bản TypeORM trước đó. Ứng dụng **chỉ import** code dưới `src/modules/`, `src/infrastructure/`, `src/shared/`, `src/config/`.

## Kiến trúc

```mermaid
flowchart TB
  Client[Client / Mobile App]
  Main[main.ts]
  Modules[modules/*]
  Shared[shared/*]
  Infra[infrastructure]
  Prisma[Prisma → SQL Server]
  Azure[Azure Blob Storage]

  Client --> Main
  Main --> Modules
  Main --> Shared
  Modules --> Infra
  Modules --> Shared
  Infra --> Prisma
  Modules --> Azure
```

| Lớp | Vị trí | Trách nhiệm |
|-----|--------|-------------|
| **Presentation** | `modules/*/controllers` | HTTP routes, Swagger, validation DTO |
| **Application** | `modules/*/services` | Nghiệp vụ, gọi UnitOfWork / external services |
| **Infrastructure** | `infrastructure/` | Prisma client, Unit of Work, transaction |
| **Shared** | `shared/` | Guard, filter, interceptor, response envelope, decorators |
| **Config** | `config/` + `.env` | Cấu hình ứng dụng |

### Unit of Work

[`UnitOfWork`](src/infrastructure/persistence/unit-of-work/unit-of-work.service.ts) bọc `PrismaService`, expose repository theo tên bảng (`sysAccount`, `sysDevice`, `sysRole`, …) và hỗ trợ `executeInTransaction()` cho giao dịch.

### Xác thực (JWT) và workflow 401

#### Đăng ký toàn cục

Trong [`main.ts`](src/main.ts), mọi route **mặc định yêu cầu JWT**, trừ khi gắn `@Public()`:

```typescript
app.useGlobalGuards(new JwtAuthGuard(app.get(Reflector)));
```

#### Luồng xử lý request

```mermaid
sequenceDiagram
    participant Client
    participant Guard as JwtAuthGuard
    participant Passport as JwtStrategy
    participant Controller
    participant Filter as HttpExceptionFilter

    Client->>Guard: Request (+ Authorization Bearer hoặc không)
    alt Route có @Public()
        Guard->>Controller: Cho qua, không check JWT
    else Route protected
        Guard->>Passport: AuthGuard jwt
        alt Thiếu token / sai / hết hạn
            Passport->>Filter: UnauthorizedException 401
            Filter->>Client: HTTP 200 + JSON StatusCode 401
        else Token hợp lệ
            Passport->>Passport: validate payload
            Passport->>Controller: request.user
        end
    end
    Controller->>Client: HTTP 200 + StatusCode 200 + Data
```

#### Các file liên quan

| File | Vai trò |
|------|---------|
| [`jwt-auth.guard.ts`](src/modules/auth/guards/jwt-auth.guard.ts) | Đọc `@Public()`; nếu không public → gọi Passport `jwt` |
| [`jwt.strategy.ts`](src/modules/auth/strategies/jwt.strategy.ts) | Lấy token từ `Authorization: Bearer`, verify HS512 / issuer / audience |
| [`public.decorator.ts`](src/shared/decorators/public.decorator.ts) | `@Public()` — bỏ qua guard (login, refresh, …) |
| [`current-user.decorator.ts`](src/shared/decorators/current-user.decorator.ts) | `@CurrentUser()` — lấy user sau khi pass guard |
| [`http-exception.filter.ts`](src/shared/filters/http-exception.filter.ts) | Bắt lỗi (kể cả 401) → envelope JSON |

#### Route public vs protected

```typescript
@Public()
@Post('login')
signIn() { ... }   // Không cần Bearer token

@Get('get-users')
getUsers(@CurrentUser() user) { ... }   // Bắt buộc Bearer token
```

#### 401 được “bắt” ở đâu?

1. **Phát sinh:** `JwtAuthGuard` → Passport → ném `UnauthorizedException` (status nội bộ **401**) khi:
   - Không có header `Authorization: Bearer`
   - Token hết hạn, sai secret, sai issuer/audience
   - Token không đúng định dạng

2. **Format response:** [`HttpExceptionFilter`](src/shared/filters/http-exception.filter.ts) đọc `exception.getStatus()` (= 401) nhưng trả **HTTP 200** với body envelope (giống template .NET):

```json
{
  "StatusCode": 401,
  "Message": "Unauthorized",
  "Data": null,
  "TotalRecord": 0
}
```

> Client cần kiểm tra field **`StatusCode`** trong body, không chỉ HTTP status.

#### Thứ tự pipeline Nest

```
Request → CORS → ValidationPipe → JwtAuthGuard → Controller
                                        ↓ (lỗi)
                              HttpExceptionFilter
```

`ResponseInterceptor` chỉ bọc response **thành công**; lỗi auth không đi qua interceptor.

#### Swagger

- **Bearer Auth** — nhập JWT sau khi `POST /api/user/login`
- Header **`x_device_udid`** — bắt buộc cho login / refresh (xem bảng header bên dưới)

#### So sánh với .NET template

| .NET | NestJS |
|------|--------|
| `JwtMiddleware` + `RequireAuthorization()` | `JwtAuthGuard` global |
| `[AllowAnonymous]` | `@Public()` |
| `ErrorHandlerMiddleware` + `BaseResponse` | `HttpExceptionFilter` + `StatusCode` trong body |

## API endpoints

| Module | Base route | Ví dụ |
|--------|------------|-------|
| User | `api/user` | `POST login`, `POST refresh-access-token`, `GET get-users` |
| File | `api/file` | `POST upload-files` |
| SysActivities | `api/sysactivities` | `POST create-activity`, `GET get-activities` |
| SysRoles | `api/sysroles` | CRUD vai trò |
| SysUserRoles | `api/sysuserroles` | Gán user ↔ role |
| SysRoleActivities | `api/sysroleactivities` | Quyền CRUD theo role |
| SysUserActivities | `api/sysuseractivities` | Quyền CRUD theo user |

Chi tiết đầy đủ: mở Swagger sau khi chạy `npm run start:dev`.

## Định dạng response

Mọi response thành công được bọc bởi [`ResponseInterceptor`](src/shared/interceptors/response.interceptor.ts):

```json
{
  "StatusCode": 200,
  "Message": "Success",
  "TotalRecord": 0,
  "Data": {}
}
```

Lỗi xử lý qua [`HttpExceptionFilter`](src/shared/filters/http-exception.filter.ts) với cùng envelope (HTTP status luôn **200**; mã lỗi nằm ở `StatusCode` — ví dụ **401** Unauthorized, **404** Not Found, **400** Bad Request).

## Header thiết bị (login / refresh)

Client gửi các header tương ứng hằng số trong [`api-resource.constant.ts`](src/shared/constants/api-resource.constant.ts):

| Header | Mô tả |
|--------|--------|
| `x_device_udid` | **Bắt buộc** — UDID thiết bị |
| `x_device_name` | Tên thiết bị |
| `x_device_os` | Hệ điều hành |
| `x_device_platform` | Phiên bản OS / platform |
| `x_app_name`, `x_app_version`, … | Metadata ứng dụng |

## Database (Prisma 7)

- Schema: [`prisma/schema.prisma`](prisma/schema.prisma) — `datasource` không chứa `url`
- Config CLI: [`prisma.config.ts`](prisma.config.ts) — `DATABASE_URL` cho migrate / generate
- Runtime: [`PrismaService`](src/infrastructure/prisma/prisma.service.ts) + `@prisma/adapter-mssql`
- Client generated: `src/generated/prisma/` (chạy `npm run prisma:generate`, tự chạy trước `npm run build` qua `prebuild`)
- **Không** dùng `prisma db push` tự ý trên **DB production** — schema khớp với migration EF Core của template .NET.

### Chuẩn bị

Đảm bảo file `.env` có `DATABASE_URL` đúng định dạng Prisma (không dùng chuỗi ADO `Server=...;Database=...`):

```env
DATABASE_URL="sqlserver://localhost:1433;database=ApiTemplate;user=sa;password=YourPassword;encrypt=true;trustServerCertificate=true"
```

```bash
npm install
```

### Sync schema xuống SQL Server

| Tình huống | Lệnh |
|------------|------|
| DB **mới** / dev, chưa có bảng `Template_Sys_*` | `npx prisma db push` |
| DB mới, muốn có file migration | `npx prisma migrate dev --name init` |
| DB **đã có** từ .NET (EF đã tạo bảng), schema khớp | Chỉ `npx prisma generate` |
| Sau khi sửa `schema.prisma` | `npx prisma generate` (+ `db push` hoặc `migrate dev` nếu đổi cấu trúc bảng) |

**DB mới — đẩy schema tạo/cập nhật bảng:**

```bash
npx prisma db push
```

**DB mới — dùng migration (có lịch sử trong `prisma/migrations/`):**

```bash
npx prisma migrate dev --name init
```

**DB đã có sẵn từ template .NET** — không cần `db push`, chỉ sinh client:

```bash
npx prisma generate
npm run start:dev
```

**Tạo DB từ template .NET (nếu dùng EF Core migration):**

```bash
cd ../Backend_Api_Template
dotnet ef database update
cd ../NestApiTemplate
npx prisma generate
```

### Lệnh Prisma thường dùng

```bash
npm run prisma:generate   # Sinh Prisma Client (src/generated/prisma)
npx prisma generate       # Tương đương
npm run prisma:studio     # GUI xem/sửa dữ liệu → http://localhost:5555
npx prisma db push        # Sync schema → DB (dev)
npx prisma migrate dev    # Tạo + apply migration (dev)
```

> **Lưu ý:** SQL Server phải đang chạy; database `ApiTemplate` nên tồn tại (hoặc user có quyền tạo DB). Port trong `DATABASE_URL` phải khớp instance SQL của bạn (ví dụ `1433` hoặc `1436`).

## Tính năng chưa hoàn thiện (template)

- `login-otp`, SMS: stub trong `AuthService`
- `login-microsoft-token`, Google: stub / cần tích hợp Graph
- `UsersService` — `create` / `update` / `delete`: placeholder
- User CRUD đầy đủ: bổ sung logic tương tự DomainService .NET

## Đổi tên dự án

1. Đổi tên thư mục và field `name` trong `package.json`
2. Cập nhật title Swagger trong [`src/main.ts`](src/main.ts)
3. Chỉnh `.env` và connection string database

## So sánh với template .NET

| ASP.NET Core | NestJS (dự án này) |
|--------------|-------------------|
| Controllers | `src/modules/*/controllers` |
| Domain services | `src/modules/*/services` |
| Infrastructure / UoW | `src/infrastructure/persistence` |
| Entity / EF Core | `prisma/schema.prisma` |
| CommonLibrary | `src/shared` |
| `appsettings.json` | `.env` + `configuration.ts` |
| JWT Middleware | `JwtAuthGuard` + `JwtStrategy` |
| Error middleware | `HttpExceptionFilter` |
| FluentValidation | `class-validator` + `ValidationPipe` |
