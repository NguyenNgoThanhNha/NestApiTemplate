import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ConflictException, NotFoundException } from '../../../../common/exceptions/app.exceptions';
import { IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { isAdminRole } from '../../../../../domain/sys/role.rules';
import { RoleDetailDto } from '../dtos/role.dtos';
import { PermissionMatrix } from '../services/permission-matrix';
import { RoleDetailReader } from '../services/role-detail.reader';
import { RoleInput } from './create-role.command';

/** Sửa tên / mô tả / ma trận quyền của role. `id` lấy từ route (không nhận từ body). */
export class UpdateRoleCommand extends RoleInput {
  id!: string;
}

@CommandHandler(UpdateRoleCommand)
export class UpdateRoleCommandHandler implements ICommandHandler<UpdateRoleCommand, RoleDetailDto> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly permissionService: IPermissionService,
  ) {}

  async execute(command: UpdateRoleCommand): Promise<RoleDetailDto> {
    const role = await this.unitOfWork
      .repository('sysRole')
      .findFirst({ where: { id: command.id }, select: { id: true, roleType: true } });
    if (!role) throw new NotFoundException('Role', command.id);
    if (isAdminRole(role)) throw new ConflictException('Không thể sửa role Admin (toàn quyền).');

    await RoleDetailReader.ensureNameAvailable(this.unitOfWork, command.name, role.id);
    await PermissionMatrix.ensureActivitiesExist(this.unitOfWork, command.activities);

    await this.unitOfWork.executeInTransaction(async () => {
      await this.unitOfWork.repository('sysRole').update({
        where: { id: role.id },
        data: { name: command.name.trim(), description: command.description?.trim() || null },
      });
      const existing = await this.unitOfWork.repository('sysRoleActivity').findMany({
        where: { roleId: role.id },
        select: { id: true, activityId: true, c: true, r: true, u: true, d: true },
      });
      await PermissionMatrix.apply(existing, command.activities, {
        create: (activityId, flags) =>
          this.unitOfWork.repository('sysRoleActivity').create({ data: { roleId: role.id, activityId, ...flags } }),
        update: (id, flags) => this.unitOfWork.repository('sysRoleActivity').update({ where: { id }, data: flags }),
        remove: (ids) => this.unitOfWork.repository('sysRoleActivity').deleteMany({ where: { id: { in: ids } } }),
      });
    });

    this.permissionService.invalidateAll();
    return RoleDetailReader.read(this.unitOfWork, role.id);
  }
}
