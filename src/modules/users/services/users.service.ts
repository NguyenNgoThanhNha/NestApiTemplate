import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { UnitOfWork } from '../../../infrastructure/persistence/unit-of-work/unit-of-work.service';
import { CommonMessage } from '../../../shared/constants/api-resource.constant';
import { KeyExistsException, KeyNotFoundException } from '../../../shared/exceptions/app.exception';
import { SysAccountRequest } from '../../../shared/request-model/permission-management/sys-account.request';
import { createResponseModel } from '../../../shared/utils/response.util';

/**
 * Quản lý tài khoản người dùng (`SysAccount`) — migrate từ `UserService` (.NET).
 *
 * .NET gốc còn `NotImplementedException`; NestJS đã implement đầy đủ CRUD + phân trang.
 */
@Injectable()
export class UsersService {
  constructor(private readonly uow: UnitOfWork) {}

  /**
   * Danh sách user có phân trang (`GET /api/user/get-users`).
   *
   * @param keyword Lọc theo userName, email hoặc code (contains, không phân biệt hoa thường tùy DB collation)
   * @param pageIndex Trang bắt đầu từ 1
   * @param pageSize Số bản ghi mỗi trang
   */
  async getList(_currentUserId: string, _username: string, keyword: string, pageIndex: number, pageSize: number) {
    const where = {
      isDeleted: false,
      ...(keyword?.trim()
        ? {
            OR: [
              { userName: { contains: keyword } },
              { email: { contains: keyword } },
              { code: { contains: keyword } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.uow.sysAccount.findMany({
        where,
        orderBy: { createdDate: 'desc' },
        skip: (pageIndex - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          code: true,
          userName: true,
          email: true,
          phoneNumber: true,
          firstName: true,
          lastName: true,
          group: true,
          base: true,
          note: true,
          avatar: true,
          createdDate: true,
          createdName: true,
        },
      }),
      this.uow.sysAccount.count({ where }),
    ]);

    return createResponseModel(data, total);
  }

  /**
   * Chi tiết một user theo `id` (`GET /api/user/get-detail/:id`).
   */
  async getDetail(_currentUserId: string, _username: string, id: string) {
    const account = await this.uow.sysAccount.findFirst({
      where: { id, isDeleted: false },
      select: {
        id: true,
        code: true,
        userName: true,
        email: true,
        phoneNumber: true,
        firstName: true,
        lastName: true,
        group: true,
        base: true,
        note: true,
        avatar: true,
        createdDate: true,
        createdName: true,
      },
    });
    if (!account) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'User'));
    }
    return createResponseModel(account, 1);
  }

  /**
   * Thông tin user đang đăng nhập (`GET /api/user/get-info-mine`).
   * Ủy quyền sang `getDetail` với id = currentUserId từ JWT.
   */
  async getInfoMine(currentUserId: string, username: string) {
    return this.getDetail(currentUserId, username, currentUserId);
  }

  /**
   * Tạo tài khoản mới (`POST /api/user/create`).
   * Không cho trùng code, userName hoặc email (bản ghi chưa xóa mềm).
   */
  async create(currentUserId: string, currentUserName: string, req: SysAccountRequest) {
    const exist = await this.uow.sysAccount.findFirst({
      where: {
        isDeleted: false,
        OR: [{ code: req.code }, { userName: req.userName }, { email: req.email }],
      },
    });
    if (exist) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'User'));
    }

    await this.uow.sysAccount.create({
      data: {
        id: randomUUID(),
        code: req.code,
        userName: req.userName,
        email: req.email,
        phoneNumber: req.phoneNumber,
        firstName: req.firstName,
        lastName: req.lastName,
        group: req.group,
        base: req.base,
        note: req.note,
        fullNameNoAccent: `${req.lastName} ${req.firstName}`.trim(),
        createdDate: new Date(),
        createdById: currentUserId,
        createdName: currentUserName,
        isDeleted: false,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /**
   * Cập nhật tài khoản (`POST /api/user/update/:id`).
   * Kiểm tra trùng lặp với các user khác (trừ chính `accountId`).
   */
  async update(
    currentUserId: string,
    currentUserName: string,
    accountId: string,
    req: SysAccountRequest,
  ) {
    const duplicate = await this.uow.sysAccount.findFirst({
      where: {
        isDeleted: false,
        id: { not: accountId },
        OR: [{ code: req.code }, { userName: req.userName }, { email: req.email }],
      },
    });
    if (duplicate) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'User'));
    }

    const account = await this.uow.sysAccount.findFirst({
      where: { id: accountId, isDeleted: false },
    });
    if (!account) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'User'));
    }

    await this.uow.sysAccount.update({
      where: { id: accountId },
      data: {
        code: req.code,
        userName: req.userName,
        email: req.email,
        phoneNumber: req.phoneNumber,
        firstName: req.firstName,
        lastName: req.lastName,
        group: req.group,
        base: req.base,
        note: req.note,
        fullNameNoAccent: `${req.lastName} ${req.firstName}`.trim(),
        updatedDate: new Date(),
        updatedById: currentUserId,
        updatedName: currentUserName,
      },
    });
    await this.uow.saveChangesAsync();
    return createResponseModel(true);
  }

  /**
   * Xóa mềm user (`DELETE /api/user/delete/:id`) — set `isDeleted = true`.
   */
  async delete(currentUserId: string, currentUserName: string, id: string) {
    const account = await this.uow.sysAccount.findFirst({ where: { id, isDeleted: false } });
    if (!account) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'User'));
    }

    await this.uow.sysAccount.update({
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
