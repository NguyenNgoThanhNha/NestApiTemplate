import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SysActivityDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;
}
