import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ConflictException, NotFoundException } from '../../../../common/exceptions/app.exceptions';
import { IPasswordHasher } from '../../../../common/interfaces/services.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { ConstMessage } from '../../../../../domain/constants/const-message';
import { ConstRole } from '../../../../../domain/constants/const-role';
import { normalizeEmail } from '../../../../../domain/sys/account.rules';
import { AuthResponse } from '../dtos/auth.dtos';
import { AuthTokenIssuer } from '../services/auth-token-issuer.service';
import { CurrentUserDtoFactory } from '../services/current-user-dto.factory';
import { StrongPassword } from '../services/password-rules';

/** Tự đăng ký tài khoản — gán role mặc định `ConstRole.defaultForRegistration`. */
export class RegisterCommand extends Command<AuthResponse> {
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(256)
  email!: string;

  @StrongPassword()
  password!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName!: string;
}

@CommandHandler(RegisterCommand)
export class RegisterCommandHandler implements ICommandHandler<RegisterCommand, AuthResponse> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly hasher: IPasswordHasher,
    private readonly tokenIssuer: AuthTokenIssuer,
    private readonly userDtoFactory: CurrentUserDtoFactory,
  ) {}

  async execute(command: RegisterCommand): Promise<AuthResponse> {
    const email = normalizeEmail(command.email);
    const passwordHash = await this.hasher.hash(command.password); // băm trước, không giữ transaction lâu

    return this.unitOfWork.executeInTransaction(async () => {
      const accounts = this.unitOfWork.repository('sysAccount');
      if ((await accounts.count({ where: { email } })) > 0) throw new ConflictException(ConstMessage.emailExists);

      const defaultRole = await this.unitOfWork
        .repository('sysRole')
        .findFirst({ where: { name: ConstRole.defaultForRegistration }, select: { id: true } });
      if (!defaultRole) throw new NotFoundException('Role', ConstRole.defaultForRegistration);

      const user = await accounts.create({
        data: {
          email,
          fullName: command.fullName.trim(),
          passwordHash,
          userRoles: { create: [{ roleId: defaultRole.id }] },
        },
        select: { id: true, email: true, fullName: true },
      });

      const tokens = await this.tokenIssuer.issue(user);
      return this.userDtoFactory.createAuthResponse(user, tokens);
    });
  }
}
