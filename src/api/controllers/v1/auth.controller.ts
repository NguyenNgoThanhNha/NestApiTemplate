import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';
import { ForgotPasswordCommand } from '../../../application/features/v1/auth/commands/forgot-password.command';
import { LoginCommand } from '../../../application/features/v1/auth/commands/login.command';
import { LogoutCommand } from '../../../application/features/v1/auth/commands/logout.command';
import { RefreshTokenCommand } from '../../../application/features/v1/auth/commands/refresh-token.command';
import { RegisterCommand } from '../../../application/features/v1/auth/commands/register.command';
import { ResetPasswordCommand } from '../../../application/features/v1/auth/commands/reset-password.command';
import { AuthResponse, CurrentUserDto } from '../../../application/features/v1/auth/dtos/auth.dtos';
import { GetCurrentUserQuery } from '../../../application/features/v1/auth/queries/get-current-user.query';
import { Public } from '../../decorators/public.decorator';

/** Đăng ký / đăng nhập / refresh / đăng xuất / quên & đặt lại mật khẩu. Rate limit theo IP (RATE_LIMIT_AUTH_PER_MINUTE). */
@ApiTags('Auth')
@Controller({ path: 'auth', version: '1' })
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.OK)
  register(@Body() command: RegisterCommand): Promise<AuthResponse> {
    return this.commandBus.execute(command);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() command: LoginCommand): Promise<AuthResponse> {
    return this.commandBus.execute(command);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() command: RefreshTokenCommand): Promise<AuthResponse> {
    return this.commandBus.execute(command);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() command: LogoutCommand): Promise<void> {
    await this.commandBus.execute(command);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(@Body() command: ForgotPasswordCommand): Promise<void> {
    await this.commandBus.execute(command);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body() command: ResetPasswordCommand): Promise<void> {
    await this.commandBus.execute(command);
  }

  /** Chỉ cần đăng nhập: trả về quyền của chính mình (FE ẩn/hiện chức năng). */
  @Get('me')
  @SkipThrottle()
  @ApiBearerAuth()
  me(): Promise<CurrentUserDto> {
    return this.queryBus.execute(new GetCurrentUserQuery());
  }
}
