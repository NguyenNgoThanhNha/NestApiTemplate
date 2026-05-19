import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, CurrentUserPayload } from '../../../shared/decorators/current-user.decorator';
import { SysRoleDto } from '../dto/sys-role.dto';
import { SysRoleService } from '../services/sys-role.service';

@ApiTags('sysroles')
@Controller('api/sysroles')
@ApiBearerAuth()
export class SysRolesController {
  constructor(private readonly service: SysRoleService) {}

  @Get('get-roles')
  getRoles(
    @CurrentUser() user: CurrentUserPayload,
    @Query('keyword') keyword = '',
    @Query('pageIndex') pageIndex = 1,
    @Query('pageSize') pageSize = 50,
  ) {
    return this.service.getRoles(user.userId, user.username, keyword, +pageIndex, +pageSize);
  }

  @Get('get-detail/:id')
  getDetail(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.getDetail(user.userId, user.username, id);
  }

  @Post('create')
  create(@CurrentUser() user: CurrentUserPayload, @Body() req: SysRoleDto) {
    return this.service.create(user.userId, user.username, req);
  }

  @Put('update/:id')
  update(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string, @Body() req: SysRoleDto) {
    return this.service.update(user.userId, user.username, id, req);
  }

  @Delete('delete/:id')
  delete(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.delete(user.userId, user.username, id);
  }
}
