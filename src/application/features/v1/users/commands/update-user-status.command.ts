import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsBoolean } from 'class-validator';
import { ConflictException, NotFoundException } from '../../../../common/exceptions/app.exceptions';
import { ICurrentUser, IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { Clock } from '../../../../../domain/common/clock';
import { UserListItemDto } from '../dtos/user.dtos';
import { UserReader } from '../services/user.reader';

/** `PATCH /users/{id}` `{ isActive }` — khóa / mở tài khoản. Khóa thì thu hồi mọi phiên đăng nhập. */
export class UpdateUserStatusCommand extends Command<UserListItemDto> {
  /** Lấy từ route. */
  id!: string;

  @IsBoolean()
  isActive!: boolean;
}

@CommandHandler(UpdateUserStatusCommand)
export class UpdateUserStatusCommandHandler implements ICommandHandler<UpdateUserStatusCommand, UserListItemDto> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly currentUser: ICurrentUser,
    private readonly permissionService: IPermissionService,
    private readonly clock: Clock,
  ) {}

  async execute(command: UpdateUserStatusCommand): Promise<UserListItemDto> {
    const user = await this.unitOfWork
      .repository('sysAccount')
      .findFirst({ where: { id: command.id }, select: { id: true } });
    if (!user) throw new NotFoundException('User', command.id);

    if (!command.isActive) {
      if (user.id === this.currentUser.userId)
        throw new ConflictException('Không thể tự khóa tài khoản của chính mình.');
      if (await UserReader.isAdmin(this.unitOfWork, user.id))
        await UserReader.ensureNotLastAdmin(this.unitOfWork, user.id);
    }

    await this.unitOfWork.executeInTransaction(async () => {
      await this.unitOfWork
        .repository('sysAccount')
        .update({ where: { id: user.id }, data: { isActive: command.isActive } });
      if (!command.isActive) {
        await this.unitOfWork.repository('sysRefreshToken').updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: this.clock.now() },
        });
      }
    });
    this.permissionService.invalidate(user.id);

    return UserReader.get(this.unitOfWork, user.id);
  }
}
