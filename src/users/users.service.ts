import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SysAccount } from '../database/entities/sys-account.entity';
import { createResponseModel } from '../common/response.util';
import { KeyNotFoundException } from '../common/exceptions/app.exception';
import { CommonMessage } from '../common/constants/api-resource.constant';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(SysAccount) private readonly accountRepo: Repository<SysAccount>,
  ) {}

  async getList(_currentUserId: string, _username: string, keyword: string, pageIndex: number, pageSize: number) {
    const qb = this.accountRepo
      .createQueryBuilder('a')
      .where('a.isDeleted = :deleted', { deleted: false });

    if (keyword?.trim()) {
      const kw = `%${keyword.toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(a.userName) LIKE :kw OR LOWER(a.email) LIKE :kw OR LOWER(a.code) LIKE :kw)',
        { kw },
      );
    }

    const total = await qb.getCount();
    const data = await qb
      .orderBy('a.createdDate', 'DESC')
      .skip((pageIndex - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return { data, totalRecord: total };
  }

  async getDetail(_currentUserId: string, _username: string, id: string) {
    const account = await this.accountRepo.findOne({ where: { id, isDeleted: false } });
    if (!account) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'User'));
    }
    return createResponseModel(account, 1);
  }

  async getInfoMine(currentUserId: string, _username: string) {
    return this.getDetail(currentUserId, _username, currentUserId);
  }

  async create() {
    throw new Error('User CRUD: implement business rules like .NET IUserService');
  }

  async update() {
    throw new Error('User CRUD: implement business rules like .NET IUserService');
  }

  async delete() {
    throw new Error('User CRUD: implement business rules like .NET IUserService');
  }
}
