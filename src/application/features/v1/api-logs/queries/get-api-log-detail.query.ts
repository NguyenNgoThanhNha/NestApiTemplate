import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '../../../../common/exceptions/app.exceptions';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { ApiLogDetailDto } from '../dtos/api-log.dtos';
import { apiLogListSelect, toApiLogListItem } from './search-api-logs.query';

/** `GET /api-logs/{id}` — chi tiết có Request / Response (đã che field nhạy cảm). */
export class GetApiLogDetailQuery extends Query<ApiLogDetailDto> {
  constructor(readonly id: number) {
    super();
  }
}

@QueryHandler(GetApiLogDetailQuery)
export class GetApiLogDetailQueryHandler implements IQueryHandler<GetApiLogDetailQuery, ApiLogDetailDto> {
  constructor(private readonly unitOfWork: IUnitOfWork) {}

  async execute(query: GetApiLogDetailQuery): Promise<ApiLogDetailDto> {
    const row = await this.unitOfWork.repository('sysLogApi').findFirst({
      where: { id: BigInt(query.id) },
      select: { ...apiLogListSelect, request: true, response: true, userAgent: true },
    });
    if (!row) throw new NotFoundException('ApiLog', query.id);
    const { request, response, userAgent, ...list } = row;
    return { ...toApiLogListItem(list), request, response, userAgent };
  }
}
