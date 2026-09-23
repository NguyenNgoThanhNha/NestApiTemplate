import { CreateRoleCommandHandler } from './commands/create-role.command';
import { DeleteRoleCommandHandler } from './commands/delete-role.command';
import { UpdateRoleCommandHandler } from './commands/update-role.command';
import { GetActivitiesQueryHandler } from './queries/get-activities.query';
import { GetRoleDetailQueryHandler } from './queries/get-role-detail.query';
import { GetRolesQueryHandler } from './queries/get-roles.query';

/** Handler của feature Roles (gồm danh mục Activity) — đăng ký trong ApplicationModule. */
export const RolesFeature = [
  GetActivitiesQueryHandler,
  GetRolesQueryHandler,
  GetRoleDetailQueryHandler,
  CreateRoleCommandHandler,
  UpdateRoleCommandHandler,
  DeleteRoleCommandHandler,
];
