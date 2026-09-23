import { Body, Controller, Get, Param, Patch, Put, Query } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PagedResult } from '../../../application/common/models/paged';
import { AssignUserRolesCommand } from '../../../application/features/v1/users/commands/assign-user-roles.command';
import { UpdateUserPermissionsCommand } from '../../../application/features/v1/users/commands/update-user-permissions.command';
import { UpdateUserStatusCommand } from '../../../application/features/v1/users/commands/update-user-status.command';
import { UserListItemDto, UserPermissionDetailDto } from '../../../application/features/v1/users/dtos/user.dtos';
import { GetUserPermissionsQuery } from '../../../application/features/v1/users/queries/get-user-permissions.query';
import { SearchUsersQuery } from '../../../application/features/v1/users/queries/search-users.query';
import { ConstActivity } from '../../../domain/constants/const-activity';
import { ActivityType } from '../../../domain/enums/activity-type.enum';
import { HasPermission } from '../../decorators/has-permission.decorator';
import { GuidParam, withRouteId } from '../../pipes/route-params';

/** Quản trị tài khoản: khóa/mở, gán role, quyền riêng từng tài khoản (chuẩn BE §4.4). */
@ApiTags('Users')
@ApiBearerAuth()
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @HasPermission(ConstActivity.user, ActivityType.Read)
  search(@Query() query: SearchUsersQuery): Promise<PagedResult<UserListItemDto>> {
    return this.queryBus.execute(query);
  }

  @Patch(':id')
  @HasPermission(ConstActivity.user, ActivityType.Update)
  updateStatus(@Param('id', GuidParam) id: string, @Body() command: UpdateUserStatusCommand): Promise<UserListItemDto> {
    return this.commandBus.execute(withRouteId(command, id));
  }

  @Put(':id/roles')
  @HasPermission(ConstActivity.user, ActivityType.Update)
  assignRoles(@Param('id', GuidParam) id: string, @Body() command: AssignUserRolesCommand): Promise<UserListItemDto> {
    return this.commandBus.execute(withRouteId(command, id));
  }

  @Get(':id/permissions')
  @HasPermission(ConstActivity.user, ActivityType.Read)
  getPermissions(@Param('id', GuidParam) id: string): Promise<UserPermissionDetailDto> {
    return this.queryBus.execute(new GetUserPermissionsQuery(id));
  }

  @Put(':id/permissions')
  @HasPermission(ConstActivity.user, ActivityType.Update)
  updatePermissions(
    @Param('id', GuidParam) id: string,
    @Body() command: UpdateUserPermissionsCommand,
  ): Promise<UserPermissionDetailDto> {
    return this.commandBus.execute(withRouteId(command, id));
  }
}
