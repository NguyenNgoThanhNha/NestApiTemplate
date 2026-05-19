/** Mirrors Common.Constant.CacheKey / CacheTime */
export const CacheKey = {
  SysActivity: 'SysActivity',
  SysRole: 'SysRole',
  SysUserRole: 'SysUserRole',
  BlackListSms: 'BlackListSms',
  UsersCache: 'UsersCache',
} as const;

export const CacheTimeMs = {
  CommonUncache: 10 * 60 * 1000,
  Otp: 5 * 60 * 1000,
  QrCode: 5 * 60 * 1000,
  blackListTtl: (): number => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return end.getTime() - Date.now();
  },
};
