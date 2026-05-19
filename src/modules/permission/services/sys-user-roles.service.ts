import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UnitOfWork } from '../../../infrastructure/persistence/unit-of-work/unit-of-work.service';
import { KeyExistsException, KeyNotFoundException } from '../../../shared/exceptions/app.exception';
import { createResponseModel } from '../../../shared/utils/response.util';

/**
 * Gán **user ↔ role** (`SysUserRole`).
 * Route: `/api/sysuserroles/*`
 */
@Injectable()
export class SysUserRolesService {
  constructor(private readonly uow: UnitOfWork) {}

  /** Lấy danh sách role của một user */
  async getUserRoles(_currentUserId: string, _currentUserName: string, userId: string) {
    const userRoles = await this.uow.sysUserRole.findMany({
      where: { userId, isDeleted: false },
      include: { role: true },
      orderBy: { role: { createdDate: 'desc' } },
    });

    const data = userRoles
      .filter((ur) => ur.role && !ur.role.isDeleted)
      .map((ur) => ({
        id: ur.id,
        roleId: ur.role!.id,
        name: ur.role!.name,
        description: ur.role!.description,
        createdDate: ur.role!.createdDate,
        creator: ur.role!.createdName,
      }));

    return { data, totalRecord: data.length };
  }

  /** Gán nhiều role cho user (`POST .../create-user-roles/{userId}`) — body: mảng Guid roleId */
  async createUserRoles(
    currentUserId: string,
    currentUserName: string,
    userId: string,
    roleIds: string[],
  ) {
    const roles = await this.uow.sysRole.findMany({
      where: { id: { in: roleIds }, isDeleted: false },
      select: { id: true },
    });
    const foundIds = roles.map((r) => r.id);
    const missing = roleIds.filter((id) => !foundIds.includes(id));
    if (missing.length) {
      throw new KeyNotFoundException(`Role with id ${missing.join(', ')} doesn't exists`);
    }

    const existing = await this.uow.sysUserRole.findMany({
      where: { userId, roleId: { in: roleIds }, isDeleted: false },
    });
    if (existing.length) {
      throw new KeyExistsException(
        `User with id ${userId} already has role with id ${existing.map((e) => e.roleId).join(', ')}`,
      );
    }

    await this.uow.sysUserRole.createMany({
      data: roleIds.map((roleId) => ({
        id: randomUUID(),
        userId,
        roleId,
        createdDate: new Date(),
        createdById: currentUserId,
        createdName: currentUserName,
        isDeleted: false,
      })),
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /** Xóa mềm các bản ghi user-role theo danh sách id mapping */
  async deleteUserRoles(currentUserId: string, currentUserName: string, ids: string[]) {
    const userRoles = await this.uow.sysUserRole.findMany({
      where: { id: { in: ids }, isDeleted: false },
    });
    if (!userRoles.length) {
      throw new KeyNotFoundException(`User role with id ${ids.join(', ')} doesn't exists`);
    }

    await this.uow.sysUserRole.updateMany({
      where: { id: { in: ids } },
      data: {
        isDeleted: true,
        updatedDate: new Date(),
        updatedById: currentUserId,
        updatedName: currentUserName,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }
}
