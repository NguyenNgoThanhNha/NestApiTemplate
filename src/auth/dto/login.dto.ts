import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  userName: string;

  @IsOptional()
  @IsString()
  password?: string;
}

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}

export class LoginByOtpDto {
  @IsString()
  @IsNotEmpty()
  userPhone: string;

  @IsString()
  @IsNotEmpty()
  otp: string;
}

export class LoginWithMsTokenDto {
  @IsString()
  @IsNotEmpty()
  token: string;

  platform = 0;
  type?: number = 0;
}
