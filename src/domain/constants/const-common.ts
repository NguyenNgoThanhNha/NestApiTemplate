/** Key cache (≈ ConstCacheKey .NET). Version tăng khi `invalidateAll()`. */
export const ConstCacheKey = {
  userPermission: (userId: string, version: number) => `perm:${version}:${userId.replace(/-/g, '').toLowerCase()}`,
} as const;

/** Tên bảng hệ thống (≈ ConstTable .NET) — dùng trong raw SQL / stored procedure. */
export const ConstTable = {
  account: 'Sys_Account',
  role: 'Sys_Role',
  activity: 'Sys_Activity',
  userRole: 'Sys_UserRole',
  roleActivity: 'Sys_RoleActivity',
  userActivity: 'Sys_UserActivity',
  refreshToken: 'Sys_RefreshToken',
  logApi: 'Sys_LogApi',
} as const;
