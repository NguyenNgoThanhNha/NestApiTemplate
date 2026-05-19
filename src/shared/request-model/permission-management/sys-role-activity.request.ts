import { IsBoolean, IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** Model.RequestModel.PermissionManagement.SysRoleActivityRequest (PascalCase JSON like .NET) */
export class SysRoleActivityRequest {
  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  Id: string;

  @ApiProperty({ default: false })
  @IsBoolean()
  C = false;

  @ApiProperty({ default: false })
  @IsBoolean()
  R = false;

  @ApiProperty({ default: false })
  @IsBoolean()
  U = false;

  @ApiProperty({ default: false })
  @IsBoolean()
  D = false;
}
