import { Controller, Get } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ActivityDto } from '../../../application/features/v1/roles/dtos/role.dtos';
import { GetActivitiesQuery } from '../../../application/features/v1/roles/queries/get-activities.query';
import { HasPermission } from '../../decorators/has-permission.decorator';

/** Danh mục chức năng (Sys_Activity) — dùng cho màn phân quyền. */
@ApiTags('Activities')
@ApiBearerAuth()
@Controller({ path: 'activities', version: '1' })
@HasPermission('ROLE:R|USER:R')
export class ActivitiesController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get()
  getAll(): Promise<ActivityDto[]> {
    return this.queryBus.execute(new GetActivitiesQuery());
  }
}
