import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, CurrentUserPayload } from '../../../shared/decorators/current-user.decorator';
import { SysRoleActivityDto } from '../dto/sys-role-activity.dto';
import { SysUserActivitiesService } from '../services/sys-user-activities.service';

@ApiTags('sysuseractivities')
@Controller('api/sysuseractivities')
@ApiBearerAuth()
export class SysUserActivitiesController {
  constructor(private readonly service: SysUserActivitiesService) {}

  @Get('get-user-activities')
  getUserActivities(@CurrentUser() user: CurrentUserPayload, @Query('userId') userId: string) {
    return this.service.getUserActivities(user.userId, user.username, userId);
  }

  @Post('create-user-activities/:userId')
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Param('userId') userId: string,
    @Body() req: SysRoleActivityDto[],
  ) {
    return this.service.createUserActivities(user.userId, user.username, userId, req);
  }

  @Put('update-user-activities')
  update(@CurrentUser() user: CurrentUserPayload, @Body() req: SysRoleActivityDto[]) {
    return this.service.updateUserActivities(user.userId, user.username, req);
  }

  @Delete('delete-user-activities')
  delete(@CurrentUser() user: CurrentUserPayload, @Body() ids: string[]) {
    return this.service.deleteUserActivities(user.userId, user.username, ids);
  }
}
