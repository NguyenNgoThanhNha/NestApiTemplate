import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UnitOfWork } from '../../../infrastructure/persistence/unit-of-work/unit-of-work.service';
import { KeyExistsException, KeyNotFoundException } from '../../../shared/exceptions/app.exception';
import { createResponseModel } from '../../../shared/utils/response.util';
import { SysRoleActivityDto } from '../dto/sys-role-activity.dto';
import { SysActivityService } from './sys-activity.service';

/**
 * Gán quyền CRUD theo **user** ↔ **activity** (override quyền so với role).
 * Dùng cùng DTO `SysRoleActivityRequest` (PascalCase: Id, C, R, U, D).
 * Route: `/api/sysuseractivities/*`
 */
@Injectable()
export class SysUserActivitiesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly activityService: SysActivityService,
  ) {}

  /** Lấy danh sách activity và quyền C/R/U/D gán trực tiếp cho user */
  async getUserActivities(_currentUserId: string, _currentUserName: string, userId: string) {
    const rows = await this.uow.sysUserActivity.findMany({
      where: { userId, isDeleted: false },
      include: { activity: true },
    });

    const data = rows
      .filter((ua) => ua.activity && !ua.activity.isDeleted)
      .map((ua) => ({
        id: ua.id,
        activityId: ua.activity!.id,
        activityName: ua.activity!.name,
        c: ua.c,
        r: ua.r,
        u: ua.u,
        d: ua.d,
      }));

    return { data, totalRecord: data.length };
  }

  /** Gán nhiều activity + quyền cho user */
  async createUserActivities(
    currentUserId: string,
    currentUserName: string,
    userId: string,
    req: SysRoleActivityDto[],
  ) {
    const activityIds = req.map((r) => r.Id);
    await this.activityService.validateActivities(activityIds);

    const existing = await this.uow.sysUserActivity.findMany({
      where: { userId, activityId: { in: activityIds }, isDeleted: false },
    });
    if (existing.length) {
      throw new KeyExistsException(
        `User with id ${userId} already has activity with id ${existing.map((e) => e.activityId).join(', ')}`,
      );
    }

    await this.uow.sysUserActivity.createMany({
      data: req.map((r) => ({
        id: randomUUID(),
        userId,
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

  /** Cập nhật quyền C/R/U/D trên mapping user-activity */
  async updateUserActivities(
    currentUserId: string,
    currentUserName: string,
    req: (SysRoleActivityDto & { id?: string })[],
  ) {
    for (const item of req) {
      if (!item.id) continue;
      await this.uow.sysUserActivity.updateMany({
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

  /** Xóa mềm các bản ghi user-activity theo id */
  async deleteUserActivities(currentUserId: string, currentUserName: string, ids: string[]) {
    const count = await this.uow.sysUserActivity.count({
      where: { id: { in: ids }, isDeleted: false },
    });
    if (!count) {
      throw new KeyNotFoundException(`User activities with id ${ids.join(', ')} doesn't exists`);
    }

    await this.uow.sysUserActivity.updateMany({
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
