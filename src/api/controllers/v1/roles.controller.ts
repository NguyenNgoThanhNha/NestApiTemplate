import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Res } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CreateRoleCommand } from '../../../application/features/v1/roles/commands/create-role.command';
import { DeleteRoleCommand } from '../../../application/features/v1/roles/commands/delete-role.command';
import { UpdateRoleCommand } from '../../../application/features/v1/roles/commands/update-role.command';
import { RoleDetailDto, RoleDto } from '../../../application/features/v1/roles/dtos/role.dtos';
import { GetRoleDetailQuery } from '../../../application/features/v1/roles/queries/get-role-detail.query';
import { GetRolesQuery } from '../../../application/features/v1/roles/queries/get-roles.query';
import { ConstActivity } from '../../../domain/constants/const-activity';
import { ActivityType } from '../../../domain/enums/activity-type.enum';
import { HasPermission } from '../../decorators/has-permission.decorator';
import { GuidParam, withRouteId } from '../../pipes/route-params';

/** Quản trị role + ma trận quyền (chuẩn BE §4.4). Role Admin không sửa/xóa được. */
@ApiTags('Roles')
@ApiBearerAuth()
@Controller({ path: 'roles', version: '1' })
export class RolesController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @HasPermission('ROLE:R|USER:R')
  getAll(): Promise<RoleDto[]> {
    return this.queryBus.execute(new GetRolesQuery());
  }

  @Get(':id')
  @HasPermission(ConstActivity.role, ActivityType.Read)
  get(@Param('id', GuidParam) id: string): Promise<RoleDetailDto> {
    return this.queryBus.execute(new GetRoleDetailQuery(id));
  }

  /** 201 + header Location (≈ CreatedAtAction). */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @HasPermission(ConstActivity.role, ActivityType.Create)
  async create(@Body() command: CreateRoleCommand, @Res({ passthrough: true }) res: Response): Promise<RoleDetailDto> {
    const role = await this.commandBus.execute(command);
    res.location(`/api/v1/roles/${role.id}`);
    return role;
  }

  @Put(':id')
  @HasPermission(ConstActivity.role, ActivityType.Update)
  update(@Param('id', GuidParam) id: string, @Body() command: UpdateRoleCommand): Promise<RoleDetailDto> {
    return this.commandBus.execute(withRouteId(command, id));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @HasPermission(ConstActivity.role, ActivityType.Delete)
  async remove(@Param('id', GuidParam) id: string): Promise<void> {
    await this.commandBus.execute(new DeleteRoleCommand(id));
  }
}
