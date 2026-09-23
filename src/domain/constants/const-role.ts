/** Cờ quyền mặc định dạng chuỗi gồm các ký tự C/R/U/D, ví dụ 'CR'. */
export type PermissionFlagsString = string;

export const ConstRole = {
  /** Giá trị Sys_Role.RoleType của role Admin (toàn quyền, không sửa/xóa được). */
  adminRoleType: 1,

  admin: 'Admin',
  user: 'User',

  /** Role mặc định cho tài khoản tự đăng ký. */
  defaultForRegistration: 'User',

  /**
   * Quyền seed mặc định cho role hệ thống — chỉ áp dụng khi role được tạo lần đầu (sau đó Admin tự chỉnh
   * trên màn quản trị). Admin không cần khai — ngầm định toàn quyền.
   */
  defaultPermissions: {
    User: [] as ReadonlyArray<readonly [activityCode: string, flags: PermissionFlagsString]>,
    // ví dụ: User: [[ConstActivity.product, 'R']],
  } as Readonly<Record<string, ReadonlyArray<readonly [string, PermissionFlagsString]>>>,
} as const;
