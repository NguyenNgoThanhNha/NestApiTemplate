import { IsNotEmpty, IsOptional, IsString, IsInt } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Model.RequestModel.Common.LoginRequest */
export class LoginRequest {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  userName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  password?: string;
}

export class RefreshTokenRequest {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}

export class SendOtpLoginRequest {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  userPhone: string;
}

export class LoginByOtpRequest extends SendOtpLoginRequest {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  otp: string;
}

export class LoginByQrCodeRequest {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  qrCode: string;
}

export class LoginWithMsTokenRequest {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  platform = 0;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  type?: number = 0;
}
