import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { SysActivity } from '../database/entities/sys-activity.entity';
import { SysRole } from '../database/entities/sys-role.entity';
import { SysRoleActivity } from '../database/entities/sys-role-activity.entity';
import { CommonMessage } from '../common/constants/api-resource.constant';
import { KeyExistsException, KeyNotFoundException } from '../common/exceptions/app.exception';
import { createResponseModel } from '../common/response.util';
import { SysRoleActivityDto } from './dto/sys-role-activity.dto';
import { SysActivityService } from './sys-activity.service';

@Injectable()
export class SysRoleActivitiesService {
  constructor(
    @InjectRepository(SysRoleActivity) private readonly roleActivityRepo: Repository<SysRoleActivity>,
    @InjectRepository(SysRole) private readonly roleRepo: Repository<SysRole>,
    @InjectRepository(SysActivity) private readonly activityRepo: Repository<SysActivity>,
    private readonly activityService: SysActivityService,
  ) {}

  async getRoleActivities(_currentUserId: string, _currentUserName: string, roleId: string) {
    const role = await this.roleRepo.findOne({ where: { id: roleId, isDeleted: false } });
    if (!role) {
      throw new KeyNotFoundException(CommonMessage.Message_DataNotFound.replace('{0}', 'Role'));
    }

    const rows = await this.roleActivityRepo
      .createQueryBuilder('ra')
      .innerJoin(SysActivity, 'a', 'a.id = ra.activityId')
      .where('ra.roleId = :roleId', { roleId })
      .andWhere('ra.isDeleted = :deleted', { deleted: false })
      .select([
        'ra.id AS id',
        'a.id AS activityId',
        'a.name AS activityName',
        'ra.c AS c',
        'ra.r AS r',
        'ra.u AS u',
        'ra.d AS d',
      ])
      .getRawMany();

    return createResponseModel(
      { roleId, roleName: role.name, activities: rows },
      rows.length,
    );
  }

  async createRoleActivities(
    currentUserId: string,
    currentUserName: string,
    roleId: string,
    req: SysRoleActivityDto[],
  ) {
    const activityIds = req.map((r) => r.Id);
    await this.activityService.validateActivities(activityIds);

    const existing = await this.roleActivityRepo.find({
      where: { roleId, activityId: In(activityIds), isDeleted: false },
    });
    if (existing.length) {
      throw new KeyExistsException(
        `Role with id ${roleId} already has activity with id ${existing.map((e) => e.activityId).join(', ')}`,
      );
    }

    const entities = req.map((r) =>
      this.roleActivityRepo.create({
        id: uuidv4(),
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
      }),
    );
    await this.roleActivityRepo.save(entities);
    return createResponseModel(true);
  }

  async updateRoleActivities(
    currentUserId: string,
    currentUserName: string,
    req: (SysRoleActivityDto & { id: string })[],
  ) {
    for (const item of req) {
      const ra = await this.roleActivityRepo.findOne({
        where: { id: (item as { id: string }).id, isDeleted: false },
      });
      if (!ra) continue;
      ra.c = item.C;
      ra.r = item.R;
      ra.u = item.U;
      ra.d = item.D;
      ra.updatedDate = new Date();
      ra.updatedById = currentUserId;
      ra.updater = currentUserName;
      await this.roleActivityRepo.save(ra);
    }
    return createResponseModel(true);
  }

  async deleteRoleActivities(currentUserId: string, currentUserName: string, ids: string[]) {
    const items = await this.roleActivityRepo.find({ where: { id: In(ids), isDeleted: false } });
    if (!items.length) {
      throw new KeyNotFoundException(`Role activities with id ${ids.join(', ')} doesn't exists`);
    }
    for (const ra of items) {
      ra.isDeleted = true;
      ra.updatedById = currentUserId;
      ra.updatedDate = new Date();
      ra.updater = currentUserName;
    }
    await this.roleActivityRepo.save(items);
    return createResponseModel(true);
  }
}
