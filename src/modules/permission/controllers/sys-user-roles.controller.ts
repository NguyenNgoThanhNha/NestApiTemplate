import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, CurrentUserPayload } from '../../../shared/decorators/current-user.decorator';
import { SysUserRolesService } from '../services/sys-user-roles.service';

@ApiTags('sysuserroles')
@Controller('api/sysuserroles')
@ApiBearerAuth()
export class SysUserRolesController {
  constructor(private readonly service: SysUserRolesService) {}

  @Get('get-user-roles')
  getUserRoles(@CurrentUser() user: CurrentUserPayload, @Query('userId') userId: string) {
    return this.service.getUserRoles(user.userId, user.username, userId);
  }

  @Post('create-user-roles/:userId')
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Param('userId') userId: string,
    @Body() roleIds: string[],
  ) {
    return this.service.createUserRoles(user.userId, user.username, userId, roleIds);
  }

  @Delete('delete-user-roles')
  delete(@CurrentUser() user: CurrentUserPayload, @Body() ids: string[]) {
    return this.service.deleteUserRoles(user.userId, user.username, ids);
  }
}
