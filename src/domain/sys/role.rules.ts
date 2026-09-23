import { ConstRole } from '../constants/const-role';

/** Role Admin (RoleType = 1): toàn quyền, không sửa/xóa được (RULES.md §5.7). */
export function isAdminRole(role: { roleType: number | null }): boolean {
  return role.roleType === ConstRole.adminRoleType;
}
