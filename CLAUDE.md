# CLAUDE.md

Backend NestJS dựng từ **NestApiTemplate** (Clean Architecture + CQRS + phân quyền 6 bảng) — bản Nest của template .NET `Projects/Backend_Api_Template`.

**Trước khi viết hoặc sửa code, đọc và tuân thủ [RULES.md](RULES.md). Mọi mục [BẮT BUỘC] không có ngoại lệ.**

Tóm tắt những điều hay bị vi phạm:
- Handler inject `IUnitOfWork`, không inject `PrismaService`; nhiều lệnh ghi → **một** `executeInTransaction`.
- Feature đặt tại `src/application/features/v1/<feature>/{commands,queries,dtos}`; một Command/Query + Handler một file; input có decorator `class-validator`.
- Controller mỏng (chỉ `commandBus`/`queryBus`), mọi endpoint có `@HasPermission(ConstActivity.x, ActivityType.Y)` hoặc `@Public()`; activity mới thêm vào `ConstActivity.all`.
- Ném exception chuẩn từ `application/common/exceptions` (không dùng `HttpException` của Nest), không try/catch trả lỗi; không trả model Prisma ra API.
- Không gán tay cột audit / `isDeleted` — extension tự làm; `delete()` là xóa mềm; thời gian qua `Clock` (UTC).
- Đổi schema → migration mới trong `prisma/migrations`. Field nhạy cảm mới → `API_LOGGING_SENSITIVE_FIELDS`.

Lệnh thường dùng:

```bash
npm run build            # prisma generate + nest build
npm run lint
npm test                 # unit
npm run test:e2e         # e2e, SQL Server thật (tạo + xóa DB test)
npm run db:migrate:deploy
npm run start:dev
```

Debug lỗi: lấy `traceId` trong ProblemDetails → `GET /api/v1/api-logs?traceId=...` → tìm `traceId` trong log ứng dụng (pino).
