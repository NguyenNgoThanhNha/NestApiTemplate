import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { SysRole } from '../database/entities/sys-role.entity';
import { SysUserRole } from '../database/entities/sys-user-role.entity';
import { KeyExistsException, KeyNotFoundException } from '../common/exceptions/app.exception';
import { createResponseModel } from '../common/response.util';

@Injectable()
export class SysUserRolesService {
  constructor(
    @InjectRepository(SysUserRole) private readonly userRoleRepo: Repository<SysUserRole>,
    @InjectRepository(SysRole) private readonly roleRepo: Repository<SysRole>,
  ) {}

  async getUserRoles(_currentUserId: string, _currentUserName: string, userId: string) {
    const userRoles = await this.userRoleRepo
      .createQueryBuilder('ur')
      .innerJoin(SysRole, 'r', 'r.id = ur.roleId')
      .where('ur.isDeleted = :deleted', { deleted: false })
      .andWhere('ur.userId = :userId', { userId })
      .andWhere('r.isDeleted = :deleted', { deleted: false })
      .select([
        'ur.id AS id',
        'r.id AS roleId',
        'r.name AS name',
        'r.description AS description',
        'r.createdDate AS createdDate',
        'r.createdName AS creator',
      ])
      .orderBy('r.createdDate', 'DESC')
      .getRawMany();

    return { data: userRoles, totalRecord: userRoles.length };
  }

  async createUserRoles(
    currentUserId: string,
    currentUserName: string,
    userId: string,
    roleIds: string[],
  ) {
    const roles = await this.roleRepo.find({
      where: { id: In(roleIds), isDeleted: false },
      select: ['id'],
    });
    const foundIds = roles.map((r) => r.id);
    const missing = roleIds.filter((id) => !foundIds.includes(id));
    if (missing.length) {
      throw new KeyNotFoundException(`Role with id ${missing.join(', ')} doesn't exists`);
    }

    const existing = await this.userRoleRepo.find({
      where: { userId, roleId: In(roleIds), isDeleted: false },
    });
    if (existing.length) {
      throw new KeyExistsException(
        `User with id ${userId} already has role with id ${existing.map((e) => e.roleId).join(', ')}`,
      );
    }

    const entities = roleIds.map((roleId) =>
      this.userRoleRepo.create({
        id: uuidv4(),
        userId,
        roleId,
        createdDate: new Date(),
        createdById: currentUserId,
        createdName: currentUserName,
        isDeleted: false,
      }),
    );
    await this.userRoleRepo.save(entities);
    return createResponseModel(true);
  }

  async deleteUserRoles(currentUserId: string, currentUserName: string, ids: string[]) {
    const userRoles = await this.userRoleRepo.find({
      where: { id: In(ids), isDeleted: false },
    });
    if (!userRoles.length) {
      throw new KeyNotFoundException(`User role with id ${ids.join(', ')} doesn't exists`);
    }
    for (const ur of userRoles) {
      ur.isDeleted = true;
      ur.updatedDate = new Date();
      ur.updatedById = currentUserId;
      ur.updater = currentUserName;
    }
    await this.userRoleRepo.save(userRoles);
    return createResponseModel(true);
  }
}
