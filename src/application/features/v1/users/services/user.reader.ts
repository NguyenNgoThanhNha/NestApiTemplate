import type { Prisma } from '../../../../../generated/prisma/client';
import { ConflictException, NotFoundException } from '../../../../common/exceptions/app.exceptions';
import { IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { PermissionFlags } from '../../../../common/security/effective-permissions';
import { ConstRole } from '../../../../../domain/constants/const-role';
import { PermissionMatrix } from '../../roles/services/permission-matrix';
import { UserListItemDto, UserPermissionDetailDto } from '../dtos/user.dtos';

/** Projection chung cho danh sách user (select cột cần thiết, không include cả entity). */
export const userListSelect = {
  id: true,
  email: true,
  fullName: true,
  isActive: true,
  createdDate: true,
  userRoles: { select: { role: { select: { id: true, name: true } } } },
} satisfies Prisma.SysAccountSelect;

type UserListRow = Prisma.SysAccountGetPayload<{ select: typeof userListSelect }>;

export const UserReader = {
  toDto(row: UserListRow): UserListItemDto {
    return {
      id: row.id,
      email: row.email,
      fullName: row.fullName,
      isActive: row.isActive,
      roles: row.userRoles.map((ur) => ur.role).sort((a, b) => a.name.localeCompare(b.name)),
      createdDate: row.createdDate,
    };
  },

  async get(unitOfWork: IUnitOfWork, userId: string): Promise<UserListItemDto> {
    const row = await unitOfWork.repository('sysAccount').findFirst({ where: { id: userId }, select: userListSelect });
    if (!row) throw new NotFoundException('User', userId);
    return UserReader.toDto(row);
  },

  async ensureExists(unitOfWork: IUnitOfWork, userId: string): Promise<void> {
    if ((await unitOfWork.repository('sysAccount').count({ where: { id: userId } })) === 0) {
      throw new NotFoundException('User', userId);
    }
  },

  async getPermissions(
    unitOfWork: IUnitOfWork,
    permissionService: IPermissionService,
    userId: string,
  ): Promise<UserPermissionDetailDto> {
    const user = await UserReader.get(unitOfWork, userId);
    const own = await unitOfWork.repository('sysUserActivity').findMany({
      where: { userId },
      select: { activityId: true, c: true, r: true, u: true, d: true },
    });
    const effective = await permissionService.getEffective(userId);
    const activities = await unitOfWork.repository('sysActivity').findMany({
      orderBy: { code: 'asc' },
      select: { id: true, code: true, name: true },
    });

    const effectiveDtos = activities.flatMap((a) => {
      const flags = effective.isAdmin ? PermissionFlags.all : effective.flagsOf(a.code);
      return flags && PermissionFlags.any(flags)
        ? [{ activityId: a.id, code: a.code, name: a.name, c: flags.c, r: flags.r, u: flags.u, d: flags.d }]
        : [];
    });

    return {
      userId,
      isAdmin: effective.isAdmin,
      roles: user.roles,
      userActivities: await PermissionMatrix.toDtos(unitOfWork, own),
      effective: effectiveDtos,
    };
  },

  isAdmin(unitOfWork: IUnitOfWork, userId: string): Promise<boolean> {
    return unitOfWork
      .repository('sysUserRole')
      .count({ where: { userId, role: { roleType: ConstRole.adminRoleType } } })
      .then((n) => n > 0);
  },

  /** Không cho khóa / gỡ quyền Admin của Admin active cuối cùng (RULES.md §5.7). */
  async ensureNotLastAdmin(unitOfWork: IUnitOfWork, userId: string): Promise<void> {
    const otherAdmins = await unitOfWork.repository('sysAccount').count({
      where: {
        id: { not: userId },
        isActive: true,
        userRoles: { some: { role: { roleType: ConstRole.adminRoleType } } },
      },
    });
    if (otherAdmins === 0) throw new ConflictException('Hệ thống phải còn ít nhất một Admin đang hoạt động.');
  },
};
