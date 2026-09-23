/** Quy tắc của Sys_RefreshToken (≈ SysRefreshToken.IsActive / Revoke .NET). */

export interface RefreshTokenState {
  expiresAt: Date;
  revokedAt: Date | null;
}

export function isRefreshTokenActive(token: RefreshTokenState, now: Date): boolean {
  return token.revokedAt === null && token.expiresAt.getTime() > now.getTime();
}
