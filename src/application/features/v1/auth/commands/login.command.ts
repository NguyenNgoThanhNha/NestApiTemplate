import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { UnauthorizedException } from '../../../../common/exceptions/app.exceptions';
import { IPasswordHasher } from '../../../../common/interfaces/services.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { ConstMessage } from '../../../../../domain/constants/const-message';
import { normalizeEmail } from '../../../../../domain/sys/account.rules';
import { AuthResponse } from '../dtos/auth.dtos';
import { AuthTokenIssuer } from '../services/auth-token-issuer.service';
import { CurrentUserDtoFactory } from '../services/current-user-dto.factory';

export class LoginCommand extends Command<AuthResponse> {
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}

@CommandHandler(LoginCommand)
export class LoginCommandHandler implements ICommandHandler<LoginCommand, AuthResponse> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly hasher: IPasswordHasher,
    private readonly tokenIssuer: AuthTokenIssuer,
    private readonly userDtoFactory: CurrentUserDtoFactory,
  ) {}

  async execute(command: LoginCommand): Promise<AuthResponse> {
    const user = await this.unitOfWork.repository('sysAccount').findFirst({
      where: { email: normalizeEmail(command.email) },
      select: { id: true, email: true, fullName: true, isActive: true, passwordHash: true },
    });

    // Cùng một thông báo cho mọi trường hợp để tránh dò email.
    if (!user || !user.isActive || !(await this.hasher.verify(user.passwordHash, command.password))) {
      throw new UnauthorizedException(ConstMessage.invalidCredentials);
    }

    const tokens = await this.tokenIssuer.issue(user);
    return this.userDtoFactory.createAuthResponse(user, tokens);
  }
}
