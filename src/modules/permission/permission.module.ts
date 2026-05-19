import { Module } from '@nestjs/common';
import { SysActivitiesController } from './controllers/sys-activities.controller';
import { SysRolesController } from './controllers/sys-roles.controller';
import { SysUserRolesController } from './controllers/sys-user-roles.controller';
import { SysRoleActivitiesController } from './controllers/sys-role-activities.controller';
import { SysUserActivitiesController } from './controllers/sys-user-activities.controller';
import { SysActivityService } from './services/sys-activity.service';
import { SysRoleService } from './services/sys-role.service';
import { SysUserRolesService } from './services/sys-user-roles.service';
import { SysRoleActivitiesService } from './services/sys-role-activities.service';
import { SysUserActivitiesService } from './services/sys-user-activities.service';

@Module({
  controllers: [
    SysActivitiesController,
    SysRolesController,
    SysUserRolesController,
    SysRoleActivitiesController,
    SysUserActivitiesController,
  ],
  providers: [
    SysActivityService,
    SysRoleService,
    SysUserRolesService,
    SysRoleActivitiesService,
    SysUserActivitiesService,
  ],
})
export class PermissionModule {}
