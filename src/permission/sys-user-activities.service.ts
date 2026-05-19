import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { SysActivity } from '../database/entities/sys-activity.entity';
import { SysUserActivity } from '../database/entities/sys-user-activity.entity';
import { KeyExistsException, KeyNotFoundException } from '../common/exceptions/app.exception';
import { createResponseModel } from '../common/response.util';
import { SysRoleActivityDto } from './dto/sys-role-activity.dto';
import { SysActivityService } from './sys-activity.service';

@Injectable()
export class SysUserActivitiesService {
  constructor(
    @InjectRepository(SysUserActivity) private readonly userActivityRepo: Repository<SysUserActivity>,
    @InjectRepository(SysActivity) private readonly activityRepo: Repository<SysActivity>,
    private readonly activityService: SysActivityService,
  ) {}

  async getUserActivities(_currentUserId: string, _currentUserName: string, userId: string) {
    const rows = await this.userActivityRepo
      .createQueryBuilder('ua')
      .innerJoin(SysActivity, 'a', 'a.id = ua.activityId')
      .where('ua.userId = :userId', { userId })
      .andWhere('ua.isDeleted = :deleted', { deleted: false })
      .select([
        'ua.id AS id',
        'a.id AS activityId',
        'a.name AS activityName',
        'ua.c AS c',
        'ua.r AS r',
        'ua.u AS u',
        'ua.d AS d',
      ])
      .getRawMany();

    return { data: rows, totalRecord: rows.length };
  }

  async createUserActivities(
    currentUserId: string,
    currentUserName: string,
    userId: string,
    req: SysRoleActivityDto[],
  ) {
    const activityIds = req.map((r) => r.Id);
    await this.activityService.validateActivities(activityIds);

    const existing = await this.userActivityRepo.find({
      where: { userId, activityId: In(activityIds), isDeleted: false },
    });
    if (existing.length) {
      throw new KeyExistsException(
        `User with id ${userId} already has activity with id ${existing.map((e) => e.activityId).join(', ')}`,
      );
    }

    const entities = req.map((r) =>
      this.userActivityRepo.create({
        id: uuidv4(),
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
      }),
    );
    await this.userActivityRepo.save(entities);
    return createResponseModel(true);
  }

  async updateUserActivities(
    currentUserId: string,
    currentUserName: string,
    req: (SysRoleActivityDto & { id: string })[],
  ) {
    for (const item of req) {
      const ua = await this.userActivityRepo.findOne({
        where: { id: (item as { id: string }).id, isDeleted: false },
      });
      if (!ua) continue;
      ua.c = item.C;
      ua.r = item.R;
      ua.u = item.U;
      ua.d = item.D;
      ua.updatedDate = new Date();
      ua.updatedById = currentUserId;
      ua.updater = currentUserName;
      await this.userActivityRepo.save(ua);
    }
    return createResponseModel(true);
  }

  async deleteUserActivities(currentUserId: string, currentUserName: string, ids: string[]) {
    const items = await this.userActivityRepo.find({ where: { id: In(ids), isDeleted: false } });
    if (!items.length) {
      throw new KeyNotFoundException(`User activities with id ${ids.join(', ')} doesn't exists`);
    }
    for (const ua of items) {
      ua.isDeleted = true;
      ua.updatedById = currentUserId;
      ua.updatedDate = new Date();
      ua.updater = currentUserName;
    }
    await this.userActivityRepo.save(items);
    return createResponseModel(true);
  }
}
