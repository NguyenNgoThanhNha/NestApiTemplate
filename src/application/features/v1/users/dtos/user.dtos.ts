import { ActivityPermissionDto, RoleRefDto } from '../../roles/dtos/role.dtos';

export class UserListItemDto {
  id!: string;
  email!: string;
  fullName!: string;
  isActive!: boolean;
  roles!: RoleRefDto[];
  createdDate!: Date;
}

/** `GET /users/{id}/permissions` → `{ roles, userActivities, effective }`. */
export class UserPermissionDetailDto {
  userId!: string;
  isAdmin!: boolean;
  roles!: RoleRefDto[];
  /** Quyền RIÊNG của tài khoản (Sys_UserActivity). */
  userActivities!: ActivityPermissionDto[];
  /** Quyền hiệu lực = Admin ? toàn quyền : OR(role, quyền riêng). */
  effective!: ActivityPermissionDto[];
}
