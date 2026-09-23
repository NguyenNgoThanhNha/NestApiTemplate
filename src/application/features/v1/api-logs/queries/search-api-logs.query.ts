import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';
import type { Prisma } from '../../../../../generated/prisma/client';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { PagedQuery, PagedResult } from '../../../../common/models/paged';
import { ApiLogListItemDto } from '../dtos/api-log.dtos';

export const apiLogListSelect = {
  id: true,
  module: true,
  traceId: true,
  ip: true,
  userId: true,
  userName: true,
  method: true,
  url: true,
  statusCode: true,
  durationMs: true,
  createdDate: true,
} satisfies Prisma.SysLogApiSelect;

type ApiLogListRow = Prisma.SysLogApiGetPayload<{ select: typeof apiLogListSelect }>;

/** id / durationMs là BIGINT → number trong JSON. */
export function toApiLogListItem(row: ApiLogListRow): ApiLogListItemDto {
  return { ...row, id: Number(row.id), durationMs: Number(row.durationMs) };
}

/**
 * Tra cứu log API để debug — thường tìm theo `traceId` lấy từ ProblemDetails (RULES.md §8.7).
 * `GET /api-logs?traceId=&userId=&url=&method=&statusCode=&from=&to=&page=&pageSize=` (không kèm body).
 */
export class SearchApiLogsQuery extends PagedQuery<PagedResult<ApiLogListItemDto>> {
  @IsOptional()
  @IsString()
  traceId?: string;

  @IsOptional()
  @IsUUID('all')
  userId?: string;

  @IsOptional()
  @IsString()
  url?: string;

  @IsOptional()
  @IsString()
  method?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  statusCode?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}

@QueryHandler(SearchApiLogsQuery)
export class SearchApiLogsQueryHandler implements IQueryHandler<SearchApiLogsQuery, PagedResult<ApiLogListItemDto>> {
  constructor(private readonly unitOfWork: IUnitOfWork) {}

  execute(q: SearchApiLogsQuery): Promise<PagedResult<ApiLogListItemDto>> {
    const where: Prisma.SysLogApiWhereInput = {};
    if (q.traceId?.trim()) where.traceId = q.traceId.trim();
    if (q.userId) where.userId = q.userId;
    if (q.url?.trim()) where.url = { contains: q.url.trim() };
    if (q.method?.trim()) where.method = q.method.trim().toUpperCase();
    if (q.statusCode !== undefined) where.statusCode = q.statusCode;
    if (q.from || q.to) where.createdDate = { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) };

    const logs = this.unitOfWork.repository('sysLogApi');
    return PagedResult.create(
      q,
      () => logs.count({ where }),
      async (skip, take) =>
        (await logs.findMany({ where, orderBy: { id: 'desc' }, skip, take, select: apiLogListSelect })).map(
          toApiLogListItem,
        ),
    );
  }
}
