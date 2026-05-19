import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UnitOfWork } from '../../../infrastructure/persistence/unit-of-work/unit-of-work.service';
import { CommonMessage } from '../../../shared/constants/api-resource.constant';
import { KeyExistsException, KeyNotFoundException } from '../../../shared/exceptions/app.exception';
import { createResponseModel } from '../../../shared/utils/response.util';
import { SysRoleActivityDto } from '../dto/sys-role-activity.dto';
import { SysActivityService } from './sys-activity.service';

/**
 * Gán quyền CRUD (C/R/U/D) theo **vai trò** ↔ **activity**.
 * Body dùng PascalCase: `Id`, `C`, `R`, `U`, `D` — khớp JSON .NET.
 * Route: `/api/sysroleactivities/*`
 */
@Injectable()
export class SysRoleActivitiesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly activityService: SysActivityService,
  ) {}

  /** Lấy danh sách activity và quyền C/R/U/D của một role */
  async getRoleActivities(_currentUserId: string, _currentUserName: string, roleId: string) {
    const role = await this.uow.sysRole.findFirst({ where: { id: roleId, isDeleted: false } });
    if (!role) {
      throw new KeyNotFoundException(CommonMessage.Message_DataNotFound.replace('{0}', 'Role'));
    }

    const rows = await this.uow.sysRoleActivity.findMany({
      where: { roleId, isDeleted: false },
      include: { activity: true },
    });

    const activities = rows
      .filter((ra) => ra.activity && !ra.activity.isDeleted)
      .map((ra) => ({
        id: ra.id,
        activityId: ra.activity!.id,
        activityName: ra.activity!.name,
        c: ra.c,
        r: ra.r,
        u: ra.u,
        d: ra.d,
      }));

    return createResponseModel({ roleId, roleName: role.name, activities }, activities.length);
  }

  /** Gán nhiều activity cho role (bulk create) — `Id` = ActivityId */
  async createRoleActivities(
    currentUserId: string,
    currentUserName: string,
    roleId: string,
    req: SysRoleActivityDto[],
  ) {
    const activityIds = req.map((r) => r.Id);
    await this.activityService.validateActivities(activityIds);

    const existing = await this.uow.sysRoleActivity.findMany({
      where: { roleId, activityId: { in: activityIds }, isDeleted: false },
    });
    if (existing.length) {
      throw new KeyExistsException(
        `Role with id ${roleId} already has activity with id ${existing.map((e) => e.activityId).join(', ')}`,
      );
    }

    await this.uow.sysRoleActivity.createMany({
      data: req.map((r) => ({
        id: randomUUID(),
        roleId,
        activityId: r.Id,
        c: r.C,
        r: r.R,
        u: r.U,
        d: r.D,
        createdById: currentUserId,
        createdDate: new Date(),
        createdName: currentUserName,
        isDeleted: false,
      })),
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /** Cập nhật quyền C/R/U/D theo từng bản ghi (cần `id` mapping trong body) */
  async updateRoleActivities(
    currentUserId: string,
    currentUserName: string,
    req: (SysRoleActivityDto & { id?: string })[],
  ) {
    for (const item of req) {
      if (!item.id) continue;
      await this.uow.sysRoleActivity.updateMany({
        where: { id: item.id, isDeleted: false },
        data: {
          c: item.C,
          r: item.R,
          u: item.U,
          d: item.D,
          updatedDate: new Date(),
          updatedById: currentUserId,
          updatedName: currentUserName,
        },
      });
    }
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /** Xóa mềm các bản ghi role-activity theo danh sách id */
  async deleteRoleActivities(currentUserId: string, currentUserName: string, ids: string[]) {
    const count = await this.uow.sysRoleActivity.count({
      where: { id: { in: ids }, isDeleted: false },
    });
    if (!count) {
      throw new KeyNotFoundException(`Role activities with id ${ids.join(', ')} doesn't exists`);
    }

    await this.uow.sysRoleActivity.updateMany({
      where: { id: { in: ids } },
      data: {
        isDeleted: true,
        updatedById: currentUserId,
        updatedDate: new Date(),
        updatedName: currentUserName,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }
}
