import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IsArray, IsUUID } from 'class-validator';
import { ConflictException, ValidationException } from '../../../../common/exceptions/app.exceptions';
import { ICurrentUser, IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { isAdminRole } from '../../../../../domain/sys/role.rules';
import { UserListItemDto } from '../dtos/user.dtos';
import { UserReader } from '../services/user.reader';

/** `PUT /users/{id}/roles` `{ roleIds: [] }` — thay toàn bộ role của tài khoản. */
export class AssignUserRolesCommand extends Command<UserListItemDto> {
  /** Lấy từ route. */
  id!: string;

  @IsArray()
  @IsUUID('all', { each: true })
  roleIds!: string[];
}

@CommandHandler(AssignUserRolesCommand)
export class AssignUserRolesCommandHandler implements ICommandHandler<AssignUserRolesCommand, UserListItemDto> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly currentUser: ICurrentUser,
    private readonly permissionService: IPermissionService,
  ) {}

  async execute(command: AssignUserRolesCommand): Promise<UserListItemDto> {
    await UserReader.ensureExists(this.unitOfWork, command.id);

    const wanted = new Set(command.roleIds.map((id) => id.toLowerCase()));
    const roleCount = await this.unitOfWork.repository('sysRole').count({ where: { id: { in: [...wanted] } } });
    if (roleCount !== wanted.size) throw new ValidationException('roleIds', 'Có role không tồn tại.');

    const current = await this.unitOfWork.repository('sysUserRole').findMany({
      where: { userId: command.id },
      select: { id: true, roleId: true, role: { select: { roleType: true } } },
    });

    const losingAdmin = current.some((ur) => isAdminRole(ur.role) && !wanted.has(ur.roleId.toLowerCase()));
    if (losingAdmin) {
      if (command.id === this.currentUser.userId)
        throw new ConflictException('Không thể tự gỡ role Admin của chính mình.');
      await UserReader.ensureNotLastAdmin(this.unitOfWork, command.id);
    }

    const removed = current.filter((ur) => !wanted.has(ur.roleId.toLowerCase())).map((ur) => ur.id);
    const added = [...wanted].filter((id) => !current.some((ur) => ur.roleId.toLowerCase() === id));

    await this.unitOfWork.executeInTransaction(async () => {
      const userRoles = this.unitOfWork.repository('sysUserRole');
      if (removed.length > 0) await userRoles.deleteMany({ where: { id: { in: removed } } });
      if (added.length > 0)
        await userRoles.createMany({ data: added.map((roleId) => ({ userId: command.id, roleId })) });
    });
    this.permissionService.invalidate(command.id);

    return UserReader.get(this.unitOfWork, command.id);
  }
}
