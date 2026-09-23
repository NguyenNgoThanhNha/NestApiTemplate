/** Quyền hiệu lực trên một activity (FE dùng để ẩn/hiện chức năng). */
export class PermissionDto {
  code!: string;
  c!: boolean;
  r!: boolean;
  u!: boolean;
  d!: boolean;
}

/** `GET /auth/me` — `{ isAdmin, roles, permissions: [{ code, c, r, u, d }] }`. */
export class CurrentUserDto {
  id!: string;
  email!: string;
  fullName!: string;
  isAdmin!: boolean;
  roles!: string[];
  permissions!: PermissionDto[];
}

export class AuthResponse {
  accessToken!: string;
  refreshToken!: string;
  accessTokenExpiresAt!: Date;
  user!: CurrentUserDto;
}
