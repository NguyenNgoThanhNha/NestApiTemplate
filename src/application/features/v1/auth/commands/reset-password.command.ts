import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { ValidationException } from '../../../../common/exceptions/app.exceptions';
import { IPasswordHasher } from '../../../../common/interfaces/services.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { TokenHasher } from '../../../../common/security/token-hasher';
import { Clock } from '../../../../../domain/common/clock';
import { isPasswordResetTokenValid, normalizeEmail, passwordChange } from '../../../../../domain/sys/account.rules';
import { StrongPassword } from '../services/password-rules';

export class ResetPasswordCommand extends Command<void> {
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  token!: string;

  @StrongPassword()
  newPassword!: string;
}

@CommandHandler(ResetPasswordCommand)
export class ResetPasswordCommandHandler implements ICommandHandler<ResetPasswordCommand, void> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly hasher: IPasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(command: ResetPasswordCommand): Promise<void> {
    const now = this.clock.now();
    const user = await this.unitOfWork.repository('sysAccount').findFirst({
      where: { email: normalizeEmail(command.email) },
      select: { id: true, passwordResetTokenHash: true, passwordResetTokenExpiresAt: true },
    });

    if (!user || !isPasswordResetTokenValid(user, TokenHasher.hash(command.token), now)) {
      throw new ValidationException('token', 'Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
    }

    const passwordHash = await this.hasher.hash(command.newPassword);
    await this.unitOfWork.executeInTransaction(async () => {
      await this.unitOfWork.repository('sysAccount').update({
        where: { id: user.id },
        data: passwordChange(passwordHash),
      });
      // Đổi mật khẩu → đăng xuất mọi phiên.
      await this.unitOfWork.repository('sysRefreshToken').updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
    });
  }
}
