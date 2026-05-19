import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, CurrentUserPayload } from '../../../shared/decorators/current-user.decorator';
import { SysActivityDto } from '../dto/sys-activity.dto';
import { SysActivityService } from '../services/sys-activity.service';

@ApiTags('sysactivities')
@Controller('api/sysactivities')
@ApiBearerAuth()
export class SysActivitiesController {
  constructor(private readonly service: SysActivityService) { }

  @Post('create-activity')
  create(@CurrentUser() user: CurrentUserPayload, @Body() req: SysActivityDto) {
    return this.service.create(user.userId, user.username, req);
  }

  @Get('get-activities')
  getActivities(
    @CurrentUser() user: CurrentUserPayload,
    @Query('keyword') keyword = '',
    @Query('pageIndex') pageIndex = 1,
    @Query('pageSize') pageSize = 50,
  ) {
    return this.service.getActivities(user.userId, user.username, keyword, +pageIndex, +pageSize);
  }

  @Get('get-detail/:id')
  getDetail(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.getDetail(user.userId, user.username, id);
  }

  @Put('update-activity/:id')
  update(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string, @Body() req: SysActivityDto) {
    return this.service.update(user.userId, user.username, id, req);
  }

  @Delete('delete-activity/:id')
  delete(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.delete(user.userId, user.username, id);
  }
}
