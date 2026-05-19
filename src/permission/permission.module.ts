import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysActivity } from '../database/entities/sys-activity.entity';
import { SysRole } from '../database/entities/sys-role.entity';
import { SysUserRole } from '../database/entities/sys-user-role.entity';
import { SysRoleActivity } from '../database/entities/sys-role-activity.entity';
import { SysUserActivity } from '../database/entities/sys-user-activity.entity';
import { SysActivitiesController } from './controllers/sys-activities.controller';
import { SysRolesController } from './controllers/sys-roles.controller';
import { SysUserRolesController } from './controllers/sys-user-roles.controller';
import { SysRoleActivitiesController } from './controllers/sys-role-activities.controller';
import { SysUserActivitiesController } from './controllers/sys-user-activities.controller';
import { SysActivityService } from './sys-activity.service';
import { SysRoleService } from './sys-role.service';
import { SysUserRolesService } from './sys-user-roles.service';
import { SysRoleActivitiesService } from './sys-role-activities.service';
import { SysUserActivitiesService } from './sys-user-activities.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SysActivity,
      SysRole,
      SysUserRole,
      SysRoleActivity,
      SysUserActivity,
    ]),
  ],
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
