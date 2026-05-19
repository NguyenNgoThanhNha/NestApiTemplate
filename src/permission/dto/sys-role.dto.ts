import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SysRoleDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;
}
