import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UnitOfWork } from '../../../infrastructure/persistence/unit-of-work/unit-of-work.service';
import { CommonMessage } from '../../../shared/constants/api-resource.constant';
import { KeyExistsException, KeyNotFoundException } from '../../../shared/exceptions/app.exception';
import { SysRoleResponse } from '../../../shared/response-model/permission-management/sys-role.response';
import { createResponseModel } from '../../../shared/utils/response.util';
import { SysRoleDto } from '../dto/sys-role.dto';

/**
 * CRUD vai trò (`SysRole`) — migrate từ `SysRoleService` (.NET).
 * Route: `/api/sysroles/*`
 */
@Injectable()
export class SysRoleService {
  constructor(private readonly uow: UnitOfWork) {}

  /**
   * Danh sách role phân trang, lọc theo tên (`GET /api/sysroles/get-roles`).
   */
  async getRoles(
    _currentUserId: string,
    _currentUserName: string,
    keyword: string,
    pageIndex: number,
    pageSize: number,
  ) {
    const kw = keyword?.toLowerCase() ?? '';
    const where = {
      isDeleted: false,
      ...(kw ? { name: { contains: kw } } : {}),
    };

    const [rows, total] = await Promise.all([
      this.uow.sysRole.findMany({
        where,
        orderBy: { createdDate: 'desc' },
        skip: (pageIndex - 1) * pageSize,
        take: pageSize,
      }),
      this.uow.sysRole.count({ where }),
    ]);

    const data: SysRoleResponse[] = rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description ?? undefined,
      createdDate: r.createdDate,
      creator: r.createdName ?? undefined,
    }));

    return createResponseModel(data, total);
  }

  /** Chi tiết một role (`GET /api/sysroles/get-detail/:id`) */
  async getDetail(_currentUserId: string, _currentUserName: string, id: string) {
    const role = await this.uow.sysRole.findFirst({ where: { id, isDeleted: false } });
    if (!role) {
      throw new KeyNotFoundException(CommonMessage.Message_DataNotFound.replace('{0}', 'Role'));
    }
    return createResponseModel(
      {
        id: role.id,
        name: role.name,
        description: role.description,
        createdDate: role.createdDate,
        creator: role.createdName,
      },
      1,
    );
  }

  /** Tạo role mới — không trùng tên (`POST /api/sysroles/create`) */
  async create(currentUserId: string, currentUserName: string, req: SysRoleDto) {
    const exist = await this.uow.sysRole.findFirst({ where: { name: req.name, isDeleted: false } });
    if (exist) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Role'));
    }

    await this.uow.sysRole.create({
      data: {
        id: randomUUID(),
        name: req.name,
        description: req.description,
        createdDate: new Date(),
        createdById: currentUserId,
        createdName: currentUserName,
        isDeleted: false,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /** Cập nhật role (`PUT /api/sysroles/update/:id`) */
  async update(currentUserId: string, currentUserName: string, id: string, req: SysRoleDto) {
    const duplicate = await this.uow.sysRole.findFirst({
      where: { name: req.name, isDeleted: false, id: { not: id } },
    });
    if (duplicate) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Role'));
    }

    const role = await this.uow.sysRole.findFirst({ where: { id, isDeleted: false } });
    if (!role) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Role'));
    }

    await this.uow.sysRole.update({
      where: { id },
      data: {
        name: req.name,
        description: req.description,
        updatedDate: new Date(),
        updatedById: currentUserId,
        updatedName: currentUserName,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /**
   * Xóa mềm role (`DELETE /api/sysroles/delete/:id`).
   * .NET còn xóa mềm `SysUserRole` và `SysRoleActivity` liên quan — có thể bổ sung tương tự.
   */
  async delete(currentUserId: string, currentUserName: string, id: string) {
    const role = await this.uow.sysRole.findFirst({ where: { id, isDeleted: false } });
    if (!role) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Role'));
    }
    await this.uow.sysRole.update({
      where: { id },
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
