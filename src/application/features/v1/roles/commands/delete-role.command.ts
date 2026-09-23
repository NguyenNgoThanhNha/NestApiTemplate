import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ConflictException, NotFoundException } from '../../../../common/exceptions/app.exceptions';
import { IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { isAdminRole } from '../../../../../domain/sys/role.rules';

export class DeleteRoleCommand extends Command<void> {
  constructor(readonly id: string) {
    super();
  }
}

@CommandHandler(DeleteRoleCommand)
export class DeleteRoleCommandHandler implements ICommandHandler<DeleteRoleCommand, void> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly permissionService: IPermissionService,
  ) {}

  async execute(command: DeleteRoleCommand): Promise<void> {
    const role = await this.unitOfWork
      .repository('sysRole')
      .findFirst({ where: { id: command.id }, select: { id: true, roleType: true } });
    if (!role) throw new NotFoundException('Role', command.id);
    if (isAdminRole(role)) throw new ConflictException('Không thể xóa role Admin.');

    // Xóa mềm role + các liên kết của nó (delete → IsDeleted = true qua extension).
    await this.unitOfWork.executeInTransaction(async () => {
      await this.unitOfWork.repository('sysUserRole').deleteMany({ where: { roleId: role.id } });
      await this.unitOfWork.repository('sysRoleActivity').deleteMany({ where: { roleId: role.id } });
      await this.unitOfWork.repository('sysRole').delete({ where: { id: role.id } });
    });

    this.permissionService.invalidateAll();
  }
}
