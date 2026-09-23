# RULES — Quy tắc BẮT BUỘC cho backend dựng từ NestApiTemplate

> Tài liệu này là **luật**, không phải gợi ý. Code review (người hoặc AI) từ chối mọi PR vi phạm mục có đánh dấu **[BẮT BUỘC]**.
> Đây là bản NestJS của `Projects/Backend_Api_Template/RULES.md` (.NET) — **cùng số mục**, mỗi mục dịch sang cách làm của Nest.
> Giải thích chi tiết và lý do: `Roadmap/projects/00-Chuan-Backend-DotNet.md` (áp dụng cho cả hai stack).

Mức độ: **[BẮT BUỘC]** = vi phạm thì không merge · **[NÊN]** = làm khác phải ghi lý do trong PR.

Bảng đối chiếu nhanh .NET → Nest:

| .NET | NestJS (template này) |
|---|---|
| MediatR `IRequest` / `IRequestHandler` | `@nestjs/cqrs` `Command<T>` / `Query<T>` + `@CommandHandler` / `@QueryHandler` |
| FluentValidation `AbstractValidator` | `class-validator` decorator trên Command/Query + `ValidationPipe` toàn cục |
| `IUnitOfWork<TContext>` + `DbSet<T>` | `IUnitOfWork` + `repository('sysRole')` (delegate Prisma) |
| `SaveChangesAsync` một lần | **một** `unitOfWork.executeInTransaction(...)` cho mọi lệnh ghi |
| `AuditSaveChangesInterceptor` + query filter | Prisma extension `persistence/extensions/audit-soft-delete.extension.ts` |
| EF migration | Prisma migration (`prisma/migrations`) |
| `[HasPermission]` | `@HasPermission(ConstActivity.x, ActivityType.Y)` / `@HasPermission('USER:R\|ROLE:R')` |
| `[AllowAnonymous]` | `@Public()` |
| `GlobalExceptionHandler` | `ProblemDetailsFilter` (`api/filters`) |
| Serilog `ILogger<T>` | `Logger` của Nest (nestjs-pino) |
| `IOptions<T>` | `registerAs` config (`src/config/*.config.ts`) + `@Inject(xxxConfig.KEY)` |
| `TimeProvider` / `FakeTimeProvider` | `Clock` / `FakeClock` (`domain/common/clock.ts`) |

---

## 1. Kiến trúc & phụ thuộc

| # | Quy tắc |
|---|---|
| 1.1 | **[BẮT BUỘC]** Hướng phụ thuộc một chiều: `api → infrastructure → application → persistence → domain`. Không import ngược chiều, không import vòng. |
| 1.2 | **[BẮT BUỘC]** `src/domain` không import `@nestjs/*`, Prisma, `express` hay bất kỳ package hạ tầng nào — chỉ TypeScript thuần (hằng số, enum, lỗi, hàm quy tắc). |
| 1.3 | **[BẮT BUỘC]** `src/persistence` chỉ chứa Prisma client, extension (audit / soft delete), adapter kết nối, migration runner. Không có logic nghiệp vụ. Schema ở `prisma/schema.prisma`. |
| 1.4 | **[BẮT BUỘC]** Controller mỏng: chỉ nhận request → `commandBus.execute(...)` / `queryBus.execute(...)` → trả kết quả. Không inject `IUnitOfWork`/Prisma, không if/else nghiệp vụ, không try/catch. |
| 1.5 | **[BẮT BUỘC]** Không tạo "Service layer" kiểu cũ (`XxxService` cho từng bảng gọi từ controller). Mỗi use case là một Command/Query handler. Service chỉ dành cho logic dùng chung giữa nhiều handler, đặt ở `features/v1/<feature>/services`. |

## 2. Cấu trúc feature (CQRS)

| # | Quy tắc |
|---|---|
| 2.1 | **[BẮT BUỘC]** Mỗi feature nằm ở `src/application/features/v1/<feature>/` với 3 nhóm `commands/`, `queries/`, `dtos/` (+ `services/` nếu cần) và một `index.ts` export mảng handler, đăng ký trong `ApplicationModule`. |
| 2.2 | **[BẮT BUỘC]** **Một Command/Query = một use case, một file** `commands/<use-case>.command.ts` / `queries/<use-case>.query.ts` chứa class Command/Query **và** Handler. Tên lớp kết thúc bằng `Command` / `Query` / `Handler`. Command kế thừa `Command<TResult>`, Query kế thừa `Query<TResult>` (hoặc `PagedQuery<TResult>`). |
| 2.3 | **[BẮT BUỘC]** Mọi Command/Query có input phải có decorator `class-validator` trên field (≈ Validator). Không validate thủ công trong controller. Handler chỉ tự kiểm tra khi cần dữ liệu đã load, lúc đó ném `new ValidationException('field', 'message')` (key camelCase). |
| 2.4 | **[BẮT BUỘC]** Trường lấy từ route (`id`) khai báo trên Command **không có decorator validate** (ValidationPipe `whitelist` sẽ bỏ nếu client gửi trong body) và gán ở controller bằng `withRouteId(command, id)` (≈ `command with { Id = id }`). |
| 2.5 | **[NÊN]** DTO là class chỉ có field (không method). Handler dùng constructor injection `private readonly`. |

## 3. Truy cập dữ liệu

| # | Quy tắc |
|---|---|
| 3.1 | **[BẮT BUỘC]** Handler/service inject `IUnitOfWork`. **Không** inject `PrismaService`/`PrismaClient`, **không** `new PrismaClient()`, **không** tự mở `mssql.ConnectionPool`. |
| 3.2 | **[BẮT BUỘC]** Handler ghi nhiều hơn một lệnh thì bọc **tất cả** lệnh ghi trong **đúng một** `unitOfWork.executeInTransaction(async () => { ... })`, và lấy `repository(...)` **bên trong** callback. Dùng nested write (`userRoles: { create: [...] }`) khi cần gắn quan hệ với bản ghi vừa tạo. Việc chậm (hash mật khẩu, gọi API ngoài) làm **trước** transaction. |
| 3.3 | **[BẮT BUỘC]** Luôn `await` Promise (ESLint `no-floating-promises`). Không dùng API đồng bộ chặn event loop (`pbkdf2Sync`, `readFileSync` trong request...). |
| 3.4 | **[BẮT BUỘC]** Query chỉ đọc dùng `select` chỉ các cột cần thiết rồi map sang DTO. **Không** `include` cả entity rồi map trong bộ nhớ ở màn danh sách. |
| 3.5 | **[BẮT BUỘC]** Không N+1: không query DB trong vòng lặp theo từng dòng (gom id rồi `where: { id: { in: ids } }`). Kiểm tra bằng `LOG_PRISMA_QUERIES=true`. |
| 3.6 | **[BẮT BUỘC]** Phân trang dùng `PagedQuery` + `PagedResult.create(query, count, fetch)` (`pageSize` ≤ 100, có `orderBy` ổn định). Không trả danh sách không giới hạn. |
| 3.7 | **[BẮT BUỘC]** Stored procedure chỉ gọi qua `unitOfWork.executeStoredProcedureGetMultiTables('[dbo].[usp_X]', { '@Param': v })`, đọc bằng `.toSimpleRead().tryRead<T>()` theo thứ tự bảng. SP được tạo bằng migration (thêm `CREATE PROCEDURE` vào `migration.sql`), không tạo tay trên DB. Chỉ dùng cho báo cáo / lọc động phức tạp. |
| 3.8 | **[BẮT BUỘC]** Không nối chuỗi SQL với input người dùng. Raw SQL dùng tagged template `unitOfWork.db.$queryRaw\`... ${value}\`` (có tham số); cấm `$queryRawUnsafe` / `$executeRawUnsafe` với input. |
| 3.9 | **[BẮT BUỘC]** Raw SQL / stored procedure **không** đi qua audit & soft-delete extension: tự lọc `IsDeleted = 0` và tự ghi cột audit trong SQL. |

## 4. Entity, database, migration

| # | Quy tắc |
|---|---|
| 4.1 | **[BẮT BUỘC]** Model nghiệp vụ có đủ 7 cột BaseEntity (`createdDate, createdById, createdName, updatedDate, updatedById, updater, isDeleted` — copy khối cột từ model `SysRole`). **Không gán tay** các cột này trong handler: audit extension tự điền từ user hiện tại (CLS) và `Clock`. |
| 4.2 | **[BẮT BUỘC]** Xóa = xóa mềm: gọi `delete()` / `deleteMany()` và extension tự đổi thành `IsDeleted = true`. Mọi `find*`/`count`/`update*` tự lọc `isDeleted: false`. Chỉ ghi `isDeleted` rõ ràng trong `where` (≈ `IgnoreQueryFilters`) khi có lý do và phải comment. |
| 4.3 | **[BẮT BUỘC]** Mapping DB khai trong `prisma/schema.prisma`: field camelCase + `@map("PascalCase")`, bảng `@@map("Sys_X")` / tên số nhiều PascalCase, kiểu cột `@db.*`, tên PK/FK/index giống quy ước EF (`PK_<Table>`, `FK_<Table>_<Ref>_<Col>`, `IX_<Table>_<Cols>`). |
| 4.4 | **[BẮT BUỘC]** Index unique trên bảng có xóa mềm phải có filter: `@@unique([...], map: "IX_...", where: raw("[IsDeleted] = 0"))` (preview `partialIndexes`). |
| 4.5 | **[BẮT BUỘC]** Đổi schema phải đi kèm migration mới trong `prisma/migrations/` (`prisma migrate dev --name <ten>` hoặc cách không cần TCP trong README). Không sửa migration đã merge; muốn sửa thì tạo migration mới. Không dùng `prisma db push` ngoài thử nghiệm cá nhân. |
| 4.6 | **[BẮT BUỘC]** Thời gian lưu UTC (`datetime2`), lấy qua `Clock` (inject), không `new Date()` trong handler. API trả ISO-8601 có `Z` (JSON của `Date`). |
| 4.7 | **[BẮT BUỘC]** Bảng có sửa đồng thời (tồn kho, trạng thái chứng từ...) phải có cột `Version Int`; client gửi lại `version`, handler cập nhật bằng `updateMany({ where: { id, version }, data: { ..., version: { increment: 1 } } })` và `count = 0` → `ConflictException(ConstMessage.concurrencyConflict)`. |
| 4.8 | **[NÊN]** Quy tắc nghiệp vụ của entity viết thành hàm thuần trong `domain/<area>/*.rules.ts` (xem `account.rules.ts`), handler gọi lại, không lặp logic. |
| 4.9 | **[BẮT BUỘC]** Model tự quyết định người tạo (bảng lịch sử, "Hệ thống" = null) phải thêm tên model vào `EXPLICIT_CREATOR_MODELS` (`persistence/extensions/audit-fields.ts`). |

## 5. Phân quyền 6 bảng

| # | Quy tắc |
|---|---|
| 5.1 | **[BẮT BUỘC]** Mọi endpoint phải có một trong ba: `@HasPermission(ConstActivity.x, ActivityType.Y)`, `@Public()` (chỉ `auth/*` công khai, `/health`), hoặc comment giải thích vì sao chỉ cần đăng nhập (ví dụ phân quyền theo dữ liệu nằm trong handler). |
| 5.2 | **[BẮT BUỘC]** Chức năng mới = thêm hằng số vào `ConstActivity` + một dòng trong `ConstActivity.all`. Seeder tự tạo `Sys_Activity`. **Không** insert tay vào DB. |
| 5.3 | **[BẮT BUỘC]** Không kiểm tra quyền theo **tên role** (`if (role === 'Admin')`). Luôn kiểm tra theo quyền: `@HasPermission` ở controller, `await currentUser.hasPermission(code, type)` (`ICurrentUser`) trong handler. |
| 5.4 | **[BẮT BUỘC]** Phân quyền theo dữ liệu (chủ bản ghi hoặc có quyền R) kiểm tra trong handler **trước** khi đọc/ghi. Không đủ quyền thì ném `ForbiddenException` (của `application/common/exceptions`). |
| 5.5 | **[BẮT BUỘC]** Đổi quyền thì phải vô hiệu cache: đổi role / trạng thái / quyền riêng của user → `permissionService.invalidate(userId)`; sửa quyền của role → `permissionService.invalidateAll()`. |
| 5.6 | **[BẮT BUỘC]** JWT chỉ chứa định danh (`sub`, `email`, `name`). Không nhét danh sách quyền vào token. |
| 5.7 | **[BẮT BUỘC]** Role Admin (`RoleType = 1`) không sửa/xóa được. Không ai tự khóa mình hoặc tự gỡ Admin của mình. Hệ thống luôn còn ít nhất một Admin active. |

## 6. Lỗi & response

| # | Quy tắc |
|---|---|
| 6.1 | **[BẮT BUỘC]** Không `try/catch` để trả lỗi trong controller/handler. Hãy **ném exception chuẩn** từ `application/common/exceptions` (KHÔNG dùng `HttpException` của Nest); `ProblemDetailsFilter` chuyển thành ProblemDetails: `ValidationException` 400 · `UnauthorizedException` 401 · `ForbiddenException` 403 · `NotFoundException` 404 · `ConflictException`/`DomainError` 409. |
| 6.2 | **[BẮT BUỘC]** Không nuốt exception (`catch {}`). Chỉ được bắt khi xử lý thật (retry, bù trừ) hoặc ở hạ tầng nền (log writer, job), và phải log cảnh báo. |
| 6.3 | **[BẮT BUỘC]** Thành công trả DTO trực tiếp (không bọc `BaseResponse`). Tạo mới → `@HttpCode(201)` (+ header `Location`), không có body → `@HttpCode(204)`. JSON camelCase, enum dạng string. |
| 6.4 | **[BẮT BUỘC]** Không trả model Prisma ra API. Luôn `select` rồi map sang DTO (không lộ `passwordHash`, cột audit...). `BigInt` đổi sang `number`. |
| 6.5 | **[BẮT BUỘC]** Lỗi 500 không được lộ stack trace hay message nội bộ ra client. Client chỉ nhận `traceId`. |

## 7. Hằng số & cấu hình

| # | Quy tắc |
|---|---|
| 7.1 | **[BẮT BUỘC]** Mã nghiệp vụ (activity, role, trạng thái, key cache, tên bảng hệ thống, thông báo dùng chung) khai trong `src/domain/constants/const-*.ts`. Không viết chuỗi trần trong handler. |
| 7.2 | **[BẮT BUỘC]** Cấu hình đọc qua config có kiểu (`registerAs` trong `src/config/*.config.ts`) và inject `@Inject(xxxConfig.KEY)`. Không đọc `process.env` rải rác trong handler/service. |
| 7.3 | **[BẮT BUỘC]** Không commit secret: `JWT_KEY`, connection string production, mật khẩu admin (`.env` đã gitignore). `JWT_KEY` phải dài ≥ 32 ký tự (app từ chối khởi động nếu ngắn hơn). |
| 7.4 | **[BẮT BUỘC]** Không hard-code email, tên người, mã khách hàng hay mã chứng từ cụ thể trong code. |

## 8. Logging & debug

| # | Quy tắc |
|---|---|
| 8.1 | **[BẮT BUỘC]** Log qua `Logger` của Nest (`new Logger(Xxx.name)`, đi qua nestjs-pino) với **dữ liệu có cấu trúc**: `logger.warn({ userId }, 'Refresh token reuse detected')`. Không nối chuỗi dữ liệu vào message, không `console.log`. |
| 8.2 | **[BẮT BUỘC]** Không tắt / di chuyển `ApiLoggingMiddleware`. Nó phải đứng **đầu pipeline** (`configureApp`, trước body parser, guard, filter). |
| 8.3 | **[BẮT BUỘC]** API nhận hoặc trả dữ liệu nhạy cảm mới (mật khẩu, OTP, token, số thẻ...) thì thêm tên field vào `API_LOGGING_SENSITIVE_FIELDS` (và default trong `api-logging.config.ts`). |
| 8.4 | **[NÊN]** API polling hoặc trả payload lớn thì thêm vào `API_LOGGING_EXCLUDED_PATHS`. |
| 8.5 | **[BẮT BUỘC]** Gọi hệ thống ngoài qua `LoggingHttpClient` (`infrastructure/logging`), không gọi `fetch`/axios trực tiếp. |
| 8.6 | **[BẮT BUỘC]** Không log mật khẩu, token hay dữ liệu cá nhân nhạy cảm ở bất kỳ level nào. |
| 8.7 | Quy trình debug: lấy `traceId` trong ProblemDetails → `GET /api/v1/api-logs?traceId=...` → xem request/response → tìm `traceId` đó trong log ứng dụng (pino) để xem stack trace. |

## 9. Dependency Injection

| # | Quy tắc |
|---|---|
| 9.1 | **[BẮT BUỘC]** `IUnitOfWork` đăng ký **một lần** trong `InfrastructureModule` (singleton, trạng thái transaction nằm trong CLS của request). Không đăng ký `UnitOfWork` riêng trong module feature, không dùng `Scope.REQUEST` cho UnitOfWork. |
| 9.2 | **[BẮT BUỘC]** Không dùng provider `Scope.REQUEST`/`TRANSIENT` để giữ dữ liệu request — dùng `nestjs-cls` (`ClsService`). Job nền / timer không đọc CLS của request. |
| 9.3 | **[BẮT BUỘC]** Không tạo vòng phụ thuộc. Ví dụ: audit extension chỉ đọc user trong CLS + `Clock`, **không** được phụ thuộc `ICurrentUser`/`IPermissionService` (dẫn tới Prisma → vòng lặp). |
| 9.4 | **[NÊN]** Inject theo interface (abstract class làm token: `IUnitOfWork`, `IPermissionService`, `IPasswordHasher`...), không inject class cài đặt. Handler khai trong `features/v1/<feature>/index.ts`, không đăng ký rải rác. |

## 10. Test & chất lượng

| # | Quy tắc |
|---|---|
| 10.1 | **[BẮT BUỘC]** `npm run build` 0 error và `npm run lint` sạch trước khi mở PR. Không thêm `eslint-disable` nếu không ghi lý do. |
| 10.2 | **[BẮT BUỘC]** Rule nghiệp vụ mới (máy trạng thái, tính toán, phân quyền theo dữ liệu) phải có unit test. Dùng `InMemoryUnitOfWork` (`test/unit/support`) — chạy qua cùng audit/soft-delete logic. |
| 10.3 | **[BẮT BUỘC]** Endpoint mới có yêu cầu quyền phải có ít nhất một e2e test cho case **403** (thiếu quyền). |
| 10.4 | **[BẮT BUỘC]** Test dùng `FakeClock` khi logic phụ thuộc thời gian. Không `setTimeout` để chờ thời gian trôi. |
| 10.5 | **[NÊN]** E2e test chạy với SQL Server thật (`npm run test:e2e` tự tạo và xóa DB test; đặt `TEST_DATABASE_URL` nếu khác `DATABASE_URL`). |

## 11. Khi sửa code có sẵn

| # | Quy tắc |
|---|---|
| 11.1 | **[BẮT BUỘC]** Trace code trước khi kết luận nguyên nhân, không sửa mò. Chưa đủ dữ kiện thì thêm log truy vết rồi báo. |
| 11.2 | **[NÊN]** Ưu tiên patch nhỏ nhất, tái sử dụng helper/service có sẵn. Không rewrite kiến trúc, không đổi API contract nếu không có yêu cầu. |
| 11.3 | **[BẮT BUỘC]** Không đổi phiên bản package lớn (major) trong PR sửa lỗi. Nâng package làm PR riêng. |

---

## Checklist PR (copy vào mô tả PR)

```text
[ ] Feature đúng features/v1/<feature>/{commands,queries,dtos}; một use case một file Command/Query + Handler
[ ] Handler dùng IUnitOfWork; nhiều lệnh ghi nằm trong MỘT executeInTransaction
[ ] Mọi Command/Query có decorator class-validator
[ ] Endpoint có @HasPermission (hoặc @Public / comment lý do); activity mới đã thêm ConstActivity.all
[ ] Query đọc: select + map DTO, không N+1 (đã xem LOG_PRISMA_QUERIES)
[ ] Không chuỗi mã nghiệp vụ trần; cấu hình qua src/config
[ ] Đổi schema có migration trong prisma/migrations
[ ] Field nhạy cảm mới đã thêm vào API_LOGGING_SENSITIVE_FIELDS
[ ] Unit test cho rule mới; e2e test case 403
[ ] npm run build, npm run lint, npm test, npm run test:e2e xanh
```

## Thêm một feature mới — các bước

1. **Schema:** thêm model vào `prisma/schema.prisma` (đủ cột BaseEntity, index unique có `where: raw("[IsDeleted] = 0")`) → tạo migration (README "Migration") → `npx prisma generate`.
2. **Domain:** quy tắc thuần trong `src/domain/<area>/*.rules.ts`, enum trong `src/domain/enums`.
3. **Constants:** thêm activity vào `ConstActivity` + `ConstActivity.all` (+ quyền mặc định trong `ConstRole.defaultPermissions` nếu cần).
4. **Application:** `features/v1/<feature>/dtos/*.dtos.ts`, `commands/create-xxx.command.ts` (Command + Handler), `queries/search-xxx.query.ts`, `index.ts` export mảng handler → thêm vào `ApplicationModule`.
5. **Api:** `src/api/controllers/v1/<feature>.controller.ts` (`@Controller({ path: 'xxx', version: '1' })`), mỗi action có `@HasPermission` → thêm vào `ApiModule`.
6. **Test:** unit test cho rule (InMemoryUnitOfWork); e2e cho happy path và 403.
7. Chạy `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e`; mở Swagger thử; xem log API trong `Sys_LogApi`.
