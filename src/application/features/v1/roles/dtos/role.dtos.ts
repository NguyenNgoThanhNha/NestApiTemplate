import { IsBoolean, IsUUID } from 'class-validator';

export class ActivityDto {
  id!: string;
  code!: string;
  name!: string;
  description!: string | null;
}

/** Một dòng ma trận quyền gửi lên (role hoặc quyền riêng của user). */
export class ActivityPermissionInput {
  @IsUUID('all')
  activityId!: string;

  @IsBoolean()
  c!: boolean;

  @IsBoolean()
  r!: boolean;

  @IsBoolean()
  u!: boolean;

  @IsBoolean()
  d!: boolean;
}

export class ActivityPermissionDto {
  activityId!: string;
  code!: string;
  name!: string;
  c!: boolean;
  r!: boolean;
  u!: boolean;
  d!: boolean;
}

export class RoleRefDto {
  id!: string;
  name!: string;
}

export class RoleDto {
  id!: string;
  name!: string;
  description!: string | null;
  isAdmin!: boolean;
  userCount!: number;
}

export class RoleDetailDto extends RoleDto {
  activities!: ActivityPermissionDto[];
}
