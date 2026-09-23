import { AssignUserRolesCommandHandler } from './commands/assign-user-roles.command';
import { UpdateUserPermissionsCommandHandler } from './commands/update-user-permissions.command';
import { UpdateUserStatusCommandHandler } from './commands/update-user-status.command';
import { GetUserPermissionsQueryHandler } from './queries/get-user-permissions.query';
import { SearchUsersQueryHandler } from './queries/search-users.query';

/** Handler của feature Users — đăng ký trong ApplicationModule. */
export const UsersFeature = [
  SearchUsersQueryHandler,
  GetUserPermissionsQueryHandler,
  UpdateUserStatusCommandHandler,
  AssignUserRolesCommandHandler,
  UpdateUserPermissionsCommandHandler,
];
