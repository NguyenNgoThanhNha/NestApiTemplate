import { Controller, Get, Param, Query } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PagedResult } from '../../../application/common/models/paged';
import { ApiLogDetailDto, ApiLogListItemDto } from '../../../application/features/v1/api-logs/dtos/api-log.dtos';
import { GetApiLogDetailQuery } from '../../../application/features/v1/api-logs/queries/get-api-log-detail.query';
import { SearchApiLogsQuery } from '../../../application/features/v1/api-logs/queries/search-api-logs.query';
import { ConstActivity } from '../../../domain/constants/const-activity';
import { ActivityType } from '../../../domain/enums/activity-type.enum';
import { HasPermission } from '../../decorators/has-permission.decorator';
import { LongParam } from '../../pipes/route-params';

/** Tra cứu log request/response API để debug (chuẩn BE §9.2 · RULES.md §8). */
@ApiTags('ApiLogs')
@ApiBearerAuth()
@Controller({ path: 'api-logs', version: '1' })
@HasPermission(ConstActivity.apiLog, ActivityType.Read)
export class ApiLogsController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get()
  search(@Query() query: SearchApiLogsQuery): Promise<PagedResult<ApiLogListItemDto>> {
    return this.queryBus.execute(query);
  }

  @Get(':id')
  get(@Param('id', LongParam) id: number): Promise<ApiLogDetailDto> {
    return this.queryBus.execute(new GetApiLogDetailQuery(id));
  }
}
