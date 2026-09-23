import { NotFoundException, ValidationException } from '../../../../common/exceptions/app.exceptions';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { isAdminRole } from '../../../../../domain/sys/role.rules';
import { RoleDetailDto } from '../dtos/role.dtos';
import { PermissionMatrix } from './permission-matrix';

export const RoleDetailReader = {
  async read(unitOfWork: IUnitOfWork, roleId: string): Promise<RoleDetailDto> {
    const role = await unitOfWork.repository('sysRole').findFirst({
      where: { id: roleId },
      select: { id: true, name: true, description: true, roleType: true, _count: { select: { userRoles: true } } },
    });
    if (!role) throw new NotFoundException('Role', roleId);

    const isAdmin = isAdminRole(role);
    const rows = isAdmin
      ? []
      : await unitOfWork.repository('sysRoleActivity').findMany({
          where: { roleId },
          select: { activityId: true, c: true, r: true, u: true, d: true },
        });

    return {
      id: role.id,
      name: role.name,
      description: role.description,
      isAdmin,
      userCount: role._count.userRoles,
      activities: await PermissionMatrix.toDtos(unitOfWork, rows),
    };
  },

  /** Tên role là duy nhất (trong các role chưa xóa). */
  async ensureNameAvailable(unitOfWork: IUnitOfWork, name: string, exceptId?: string): Promise<void> {
    const taken = await unitOfWork.repository('sysRole').count({
      where: { name: name.trim(), ...(exceptId ? { id: { not: exceptId } } : {}) },
    });
    if (taken > 0) throw new ValidationException('name', 'Tên role đã tồn tại.');
  },
};
