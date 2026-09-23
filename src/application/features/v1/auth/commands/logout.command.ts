import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsOptional, IsString } from 'class-validator';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { TokenHasher } from '../../../../common/security/token-hasher';
import { Clock } from '../../../../../domain/common/clock';

/** Thu hồi refresh token hiện tại (idempotent — token không tồn tại vẫn trả 204). */
export class LogoutCommand extends Command<void> {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

@CommandHandler(LogoutCommand)
export class LogoutCommandHandler implements ICommandHandler<LogoutCommand, void> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(command: LogoutCommand): Promise<void> {
    if (!command.refreshToken?.trim()) return;

    await this.unitOfWork.repository('sysRefreshToken').updateMany({
      where: { tokenHash: TokenHasher.hash(command.refreshToken), revokedAt: null },
      data: { revokedAt: this.clock.now() },
    });
  }
}
