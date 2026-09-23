import { Logger } from '@nestjs/common';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsNotEmpty, IsString } from 'class-validator';
import { UnauthorizedException } from '../../../../common/exceptions/app.exceptions';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { TokenHasher } from '../../../../common/security/token-hasher';
import { Clock } from '../../../../../domain/common/clock';
import { isRefreshTokenActive } from '../../../../../domain/sys/refresh-token.rules';
import { AuthResponse } from '../dtos/auth.dtos';
import { AuthTokenIssuer } from '../services/auth-token-issuer.service';
import { CurrentUserDtoFactory } from '../services/current-user-dto.factory';

export class RefreshTokenCommand extends Command<AuthResponse> {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

/**
 * Rotation: mỗi lần refresh, token cũ bị revoke và thay bằng token mới.
 * Token đã revoke bị dùng lại (dấu hiệu bị đánh cắp) → revoke toàn bộ phiên của user.
 */
@CommandHandler(RefreshTokenCommand)
export class RefreshTokenCommandHandler implements ICommandHandler<RefreshTokenCommand, AuthResponse> {
  private readonly logger = new Logger(RefreshTokenCommandHandler.name);

  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly tokenIssuer: AuthTokenIssuer,
    private readonly userDtoFactory: CurrentUserDtoFactory,
    private readonly clock: Clock,
  ) {}

  async execute(command: RefreshTokenCommand): Promise<AuthResponse> {
    const now = this.clock.now();
    const tokens = this.unitOfWork.repository('sysRefreshToken');

    const stored = await tokens.findFirst({
      where: { tokenHash: TokenHasher.hash(command.refreshToken), user: {} },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
        user: { select: { id: true, email: true, fullName: true, isActive: true } },
      },
    });
    if (!stored) throw new UnauthorizedException('Refresh token không hợp lệ.');

    if (stored.revokedAt !== null) {
      this.logger.warn({ userId: stored.userId }, 'Refresh token reuse detected; revoking all sessions');
      await tokens.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: now } });
      throw new UnauthorizedException('Refresh token đã bị thu hồi.');
    }

    if (!isRefreshTokenActive(stored, now) || !stored.user.isActive) {
      throw new UnauthorizedException('Refresh token đã hết hạn.');
    }

    return this.unitOfWork.executeInTransaction(async () => {
      const issued = await this.tokenIssuer.issue(stored.user);
      // Lấy repository BÊN TRONG callback để tham gia transaction.
      await this.unitOfWork.repository('sysRefreshToken').update({
        where: { id: stored.id },
        data: { revokedAt: now, replacedByTokenHash: issued.refreshTokenHash },
      });
      return this.userDtoFactory.createAuthResponse(stored.user, issued);
    });
  }
}
