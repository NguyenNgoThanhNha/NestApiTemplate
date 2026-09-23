import { Inject } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { IEmailSender, IJwtTokenService } from '../../../../common/interfaces/services.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { TokenHasher } from '../../../../common/security/token-hasher';
import { appConfig } from '../../../../../config/app.config';
import { Clock } from '../../../../../domain/common/clock';
import { normalizeEmail } from '../../../../../domain/sys/account.rules';

const TOKEN_LIFETIME_MS = 30 * 60 * 1000;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Gửi link đặt lại mật khẩu (luôn trả 204 — không tiết lộ email có tồn tại hay không). */
export class ForgotPasswordCommand extends Command<void> {
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}

@CommandHandler(ForgotPasswordCommand)
export class ForgotPasswordCommandHandler implements ICommandHandler<ForgotPasswordCommand, void> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly jwt: IJwtTokenService,
    private readonly email: IEmailSender,
    private readonly clock: Clock,
    @Inject(appConfig.KEY) private readonly app: ConfigType<typeof appConfig>,
  ) {}

  async execute(command: ForgotPasswordCommand): Promise<void> {
    const accounts = this.unitOfWork.repository('sysAccount');
    const user = await accounts.findFirst({
      where: { email: normalizeEmail(command.email) },
      select: { id: true, email: true, fullName: true, isActive: true },
    });
    if (!user || !user.isActive) return;

    const token = this.jwt.generateSecureToken();
    await accounts.update({
      where: { id: user.id },
      data: {
        passwordResetTokenHash: TokenHasher.hash(token),
        passwordResetTokenExpiresAt: new Date(this.clock.now().getTime() + TOKEN_LIFETIME_MS),
      },
    });

    const link =
      `${this.app.frontendBaseUrl.replace(/\/+$/, '')}/reset-password` +
      `?email=${encodeURIComponent(user.email)}&token=${encodeURIComponent(token)}`;
    await this.email.send(
      user.email,
      'Đặt lại mật khẩu',
      `<p>Xin chào ${escapeHtml(user.fullName)},</p>` +
        `<p>Nhấn vào <a href="${escapeHtml(link)}">đây</a> để đặt lại mật khẩu (hiệu lực 30 phút).</p>`,
    );
  }
}
