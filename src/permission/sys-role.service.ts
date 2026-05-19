import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { SysRole } from '../database/entities/sys-role.entity';
import { CommonMessage } from '../common/constants/api-resource.constant';
import { KeyExistsException, KeyNotFoundException } from '../common/exceptions/app.exception';
import { createResponseModel } from '../common/response.util';
import { SysRoleDto } from './dto/sys-role.dto';

@Injectable()
export class SysRoleService {
  constructor(@InjectRepository(SysRole) private readonly roleRepo: Repository<SysRole>) {}

  async getRoles(
    _currentUserId: string,
    _currentUserName: string,
    keyword: string,
    pageIndex: number,
    pageSize: number,
  ) {
    const kw = keyword?.toLowerCase() ?? '';
    const qb = this.roleRepo
      .createQueryBuilder('r')
      .where('r.isDeleted = :deleted', { deleted: false });

    if (kw) {
      qb.andWhere('LOWER(r.name) LIKE :kw', { kw: `%${kw}%` });
    }

    const total = await qb.getCount();
    const data = await qb
      .orderBy('r.createdDate', 'DESC')
      .skip((pageIndex - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return {
      data: data.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        createdDate: r.createdDate,
        creator: r.createdName,
      })),
      totalRecord: total,
    };
  }

  async getDetail(_currentUserId: string, _currentUserName: string, id: string) {
    const role = await this.roleRepo.findOne({ where: { id, isDeleted: false } });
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

  async create(currentUserId: string, currentUserName: string, req: SysRoleDto) {
    const exist = await this.roleRepo.findOne({ where: { name: req.name, isDeleted: false } });
    if (exist) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Role'));
    }

    const role = this.roleRepo.create({
      id: uuidv4(),
      name: req.name,
      description: req.description,
      createdDate: new Date(),
      createdById: currentUserId,
      createdName: currentUserName,
      isDeleted: false,
    });
    await this.roleRepo.save(role);
    return createResponseModel(true);
  }

  async update(currentUserId: string, currentUserName: string, id: string, req: SysRoleDto) {
    const exist = await this.roleRepo.findOne({
      where: { name: req.name, isDeleted: false },
    });
    if (exist && exist.id !== id) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Role'));
    }

    const role = await this.roleRepo.findOne({ where: { id, isDeleted: false } });
    if (!role) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Role'));
    }

    role.name = req.name;
    role.description = req.description;
    role.updatedDate = new Date();
    role.updatedById = currentUserId;
    role.updater = currentUserName;
    await this.roleRepo.save(role);
    return createResponseModel(true);
  }

  async delete(currentUserId: string, currentUserName: string, id: string) {
    const role = await this.roleRepo.findOne({ where: { id, isDeleted: false } });
    if (!role) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Role'));
    }
    role.isDeleted = true;
    role.updatedDate = new Date();
    role.updatedById = currentUserId;
    role.updater = currentUserName;
    await this.roleRepo.save(role);
    return createResponseModel(true);
  }
}
