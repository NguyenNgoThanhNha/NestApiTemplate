import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, CurrentUserPayload } from '../../../shared/decorators/current-user.decorator';
import { SysRoleActivityDto } from '../dto/sys-role-activity.dto';
import { SysRoleActivitiesService } from '../services/sys-role-activities.service';

@ApiTags('sysroleactivities')
@Controller('api/sysroleactivities')
@ApiBearerAuth()
export class SysRoleActivitiesController {
  constructor(private readonly service: SysRoleActivitiesService) {}

  @Get('get-role-activities/:roleId')
  getRoleActivities(@CurrentUser() user: CurrentUserPayload, @Param('roleId') roleId: string) {
    return this.service.getRoleActivities(user.userId, user.username, roleId);
  }

  @Post('create-role-activities/:roleId')
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Param('roleId') roleId: string,
    @Body() req: SysRoleActivityDto[],
  ) {
    return this.service.createRoleActivities(user.userId, user.username, roleId, req);
  }

  @Put('update-role-activities')
  update(@CurrentUser() user: CurrentUserPayload, @Body() req: SysRoleActivityDto[]) {
    return this.service.updateRoleActivities(user.userId, user.username, req);
  }

  @Delete('delete-role-activities')
  delete(@CurrentUser() user: CurrentUserPayload, @Body() ids: string[]) {
    return this.service.deleteRoleActivities(user.userId, user.username, ids);
  }
}
