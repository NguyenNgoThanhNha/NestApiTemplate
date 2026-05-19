import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { SysActivity } from '../database/entities/sys-activity.entity';
import { SysRoleActivity } from '../database/entities/sys-role-activity.entity';
import { SysUserActivity } from '../database/entities/sys-user-activity.entity';
import { CommonMessage } from '../common/constants/api-resource.constant';
import { KeyExistsException, KeyNotFoundException } from '../common/exceptions/app.exception';
import { createResponseModel } from '../common/response.util';
import { SysActivityDto } from './dto/sys-activity.dto';

@Injectable()
export class SysActivityService {
  constructor(
    @InjectRepository(SysActivity) private readonly activityRepo: Repository<SysActivity>,
    @InjectRepository(SysUserActivity) private readonly userActivityRepo: Repository<SysUserActivity>,
    @InjectRepository(SysRoleActivity) private readonly roleActivityRepo: Repository<SysRoleActivity>,
  ) {}

  async getActivities(
    _currentUserId: string,
    _currentUserName: string,
    keyword: string,
    pageIndex: number,
    pageSize: number,
  ) {
    const kw = keyword?.toLowerCase() ?? '';
    const qb = this.activityRepo
      .createQueryBuilder('a')
      .where('a.isDeleted = :deleted', { deleted: false });

    if (kw) {
      qb.andWhere('(LOWER(a.code) LIKE :kw OR LOWER(a.name) LIKE :kw)', { kw: `%${kw}%` });
    }

    const total = await qb.getCount();
    const data = await qb
      .select([
        'a.id AS id',
        'a.code AS code',
        'a.name AS name',
        'a.description AS description',
        'a.createdName AS creator',
        'a.createdDate AS createdDate',
      ])
      .orderBy('a.createdDate', 'DESC')
      .offset((pageIndex - 1) * pageSize)
      .limit(pageSize)
      .getRawMany();

    return { data, totalRecord: total };
  }

  async getDetail(_currentUserId: string, _currentUserName: string, id: string) {
    const activity = await this.activityRepo.findOne({ where: { id, isDeleted: false } });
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

  async create(currentUserId: string, currentUserName: string, req: SysActivityDto) {
    const exist = await this.activityRepo
      .createQueryBuilder('a')
      .where('a.isDeleted = :deleted', { deleted: false })
      .andWhere('(a.code = :code OR a.name = :name)', { code: req.code, name: req.name })
      .getOne();
    if (exist) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Activity'));
    }

    const activity = this.activityRepo.create({
      id: uuidv4(),
      code: req.code,
      name: req.name,
      description: req.description,
      createdById: currentUserId,
      createdDate: new Date(),
      createdName: currentUserName,
      isDeleted: false,
    });
    await this.activityRepo.save(activity);
    return createResponseModel(true);
  }

  async update(currentUserId: string, currentUserName: string, id: string, req: SysActivityDto) {
    const activity = await this.activityRepo.findOne({ where: { id, isDeleted: false } });
    if (!activity) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Activity'));
    }

    const exist = await this.activityRepo
      .createQueryBuilder('a')
      .where('a.id != :id', { id })
      .andWhere('a.isDeleted = :deleted', { deleted: false })
      .andWhere('(a.code = :code OR a.name = :name)', { code: req.code, name: req.name })
      .getOne();

    if (exist) {
      throw new KeyExistsException(CommonMessage.Message_Exists.replace('{0}', 'Activity'));
    }

    Object.assign(activity, {
      code: req.code,
      name: req.name,
      description: req.description,
      updatedDate: new Date(),
      updater: currentUserName,
      updatedById: currentUserId,
    });
    await this.activityRepo.save(activity);
    return createResponseModel(true);
  }

  async delete(currentUserId: string, currentUserName: string, id: string) {
    const activity = await this.activityRepo.findOne({ where: { id, isDeleted: false } });
    if (!activity) {
      throw new KeyNotFoundException(CommonMessage.Message_NotFound.replace('{0}', 'Activity'));
    }

    activity.isDeleted = true;
    activity.updatedDate = new Date();
    activity.updater = currentUserName;
    activity.updatedById = currentUserId;

    const userActivities = await this.userActivityRepo.find({
      where: { activityId: id, isDeleted: false },
    });
    const roleActivities = await this.roleActivityRepo.find({
      where: { activityId: id, isDeleted: false },
    });

    for (const ua of userActivities) {
      ua.isDeleted = true;
      ua.updatedDate = new Date();
      ua.updater = currentUserName;
      ua.updatedById = currentUserId;
    }
    for (const ra of roleActivities) {
      ra.isDeleted = true;
      ra.updatedDate = new Date();
      ra.updater = currentUserName;
      ra.updatedById = currentUserId;
    }

    await this.userActivityRepo.save(userActivities);
    await this.roleActivityRepo.save(roleActivities);
    await this.activityRepo.save(activity);
    return createResponseModel(true);
  }

  async validateActivities(activityIds: string[]) {
    const activities = await this.activityRepo.find({
      where: { id: In(activityIds), isDeleted: false },
      select: ['id'],
    });
    const found = activities.map((a) => a.id);
    const missing = activityIds.filter((id) => !found.includes(id));
    if (missing.length) {
      throw new KeyNotFoundException(
        `Activity with id ${missing.join(', ')} doesn't exists`,
      );
    }
    return true;
  }
}
