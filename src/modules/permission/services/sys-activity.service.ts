import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UnitOfWork } from '../../../infrastructure/persistence/unit-of-work/unit-of-work.service';
import { CommonMessage } from '../../../shared/constants/api-resource.constant';
import { KeyExistsException, KeyNotFoundException } from '../../../shared/exceptions/app.exception';
import { createResponseModel } from '../../../shared/utils/response.util';
import { SysActivityDto } from '../dto/sys-activity.dto';

/**
 * CRUD chức năng / màn hình (`SysActivity`) — migrate từ `SysActivityService` (.NET).
 * Route: `/api/sysactivities/*`
 */
@Injectable()
export class SysActivityService {
  constructor(private readonly uow: UnitOfWork) {}

  /** Danh sách activity phân trang, lọc theo code hoặc name */
  async getActivities(
    _currentUserId: string,
    _currentUserName: string,
    keyword: string,
    pageIndex: number,
    pageSize: number,
  ) {
    const kw = keyword?.toLowerCase() ?? '';
    const where = {
      isDeleted: false,
      ...(kw ? { OR: [{ code: { contains: kw } }, { name: { contains: kw } }] } : {}),
    };

    const [data, total] = await Promise.all([
      this.uow.sysActivity.findMany({
        where,
        orderBy: { createdDate: 'desc' },
        skip: (pageIndex - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          createdName: true,
          createdDate: true,
        },
      }),
      this.uow.sysActivity.count({ where }),
    ]);

    return createResponseModel(
      data.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        description: a.description,
        creator: a.createdName,
        createdDate: a.createdDate,
      })),
      total,
    );
  }

  /** Chi tiết một activity theo id */
  async getDetail(_currentUserId: string, _currentUserName: string, id: string) {
    const activity = await this.uow.sysActivity.findFirst({ where: { id, isDeleted: false } });
    if (!activity) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Activity'));
    }
    return createResponseModel(
      {
        id: activity.id,
        code: activity.code,
        name: activity.name,
        description: activity.description,
        creator: activity.createdName,
        createdDate: activity.createdDate,
      },
      1,
    );
  }

  /** Tạo activity — không trùng code hoặc name */
  async create(currentUserId: string, currentUserName: string, req: SysActivityDto) {
    const exist = await this.uow.sysActivity.findFirst({
      where: {
        isDeleted: false,
        OR: [{ code: req.code }, { name: req.name }],
      },
    });
    if (exist) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Activity'));
    }

    await this.uow.sysActivity.create({
      data: {
        id: randomUUID(),
        code: req.code,
        name: req.name,
        description: req.description,
        createdById: currentUserId,
        createdDate: new Date(),
        createdName: currentUserName,
        isDeleted: false,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /** Cập nhật activity */
  async update(currentUserId: string, currentUserName: string, id: string, req: SysActivityDto) {
    const activity = await this.uow.sysActivity.findFirst({ where: { id, isDeleted: false } });
    if (!activity) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Activity'));
    }

    const exist = await this.uow.sysActivity.findFirst({
      where: {
        id: { not: id },
        isDeleted: false,
        OR: [{ code: req.code }, { name: req.name }],
      },
    });
    if (exist) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Activity'));
    }

    await this.uow.sysActivity.update({
      where: { id },
      data: {
        code: req.code,
        name: req.name,
        description: req.description,
        updatedDate: new Date(),
        updatedName: currentUserName,
        updatedById: currentUserId,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /**
   * Xóa mềm activity và **cascade** xóa mềm mapping `SysUserActivity`, `SysRoleActivity`.
   * Dùng transaction để đảm bảo đồng bộ (giống .NET UpdateRange).
   */
  async delete(currentUserId: string, currentUserName: string, id: string) {
    await this.uow.executeInTransaction(async (tx) => {
      const activity = await tx.sysActivity.findFirst({ where: { id, isDeleted: false } });
      if (!activity) {
        throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Activity'));
      }

      await tx.sysActivity.update({
        where: { id },
        data: {
          isDeleted: true,
          updatedDate: new Date(),
          updatedName: currentUserName,
          updatedById: currentUserId,
        },
      });

      await tx.sysUserActivity.updateMany({
        where: { activityId: id, isDeleted: false },
        data: {
          isDeleted: true,
          updatedDate: new Date(),
          updatedName: currentUserName,
          updatedById: currentUserId,
        },
      });

      await tx.sysRoleActivity.updateMany({
        where: { activityId: id, isDeleted: false },
        data: {
          isDeleted: true,
          updatedDate: new Date(),
          updatedName: currentUserName,
          updatedById: currentUserId,
        },
      });
    });

    return createResponseModel(true);
  }

  /**
   * Kiểm tra tất cả `activityIds` tồn tại và chưa bị xóa mềm.
   * Dùng trước khi gán activity vào role/user.
   */
  async validateActivities(activityIds: string[]) {
    const activities = await this.uow.sysActivity.findMany({
      where: { id: { in: activityIds }, isDeleted: false },
      select: { id: true },
    });
    const found = activities.map((a) => a.id);
    const missing = activityIds.filter((id) => !found.includes(id));
    if (missing.length) {
      throw new KeyNotFoundException(`Activity with id ${missing.join(', ')} doesn't exists`);
    }
    return true;
  }
}
