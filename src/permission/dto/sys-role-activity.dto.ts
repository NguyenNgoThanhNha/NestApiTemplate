import { IsBoolean, IsNotEmpty, IsUUID } from 'class-validator';

/** Matches .NET SysRoleActivityRequest — Id is ActivityId */
export class SysRoleActivityDto {
  @IsUUID()
  @IsNotEmpty()
  Id: string;

  @IsBoolean()
  C: boolean;

  @IsBoolean()
  R: boolean;

  @IsBoolean()
  U: boolean;

  @IsBoolean()
  D: boolean;
}
