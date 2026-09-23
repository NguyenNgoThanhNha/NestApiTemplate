import { ForgotPasswordCommandHandler } from './commands/forgot-password.command';
import { LoginCommandHandler } from './commands/login.command';
import { LogoutCommandHandler } from './commands/logout.command';
import { RefreshTokenCommandHandler } from './commands/refresh-token.command';
import { RegisterCommandHandler } from './commands/register.command';
import { ResetPasswordCommandHandler } from './commands/reset-password.command';
import { GetCurrentUserQueryHandler } from './queries/get-current-user.query';
import { AuthTokenIssuer } from './services/auth-token-issuer.service';
import { CurrentUserDtoFactory } from './services/current-user-dto.factory';

/** Handler + service của feature Auth — đăng ký trong ApplicationModule. */
export const AuthFeature = [
  RegisterCommandHandler,
  LoginCommandHandler,
  RefreshTokenCommandHandler,
  LogoutCommandHandler,
  ForgotPasswordCommandHandler,
  ResetPasswordCommandHandler,
  GetCurrentUserQueryHandler,
  AuthTokenIssuer,
  CurrentUserDtoFactory,
];
