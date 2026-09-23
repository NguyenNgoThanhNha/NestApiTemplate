import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { ActivityPermissionInput } from '../../roles/dtos/role.dtos';
import { PermissionMatrix } from '../../roles/services/permission-matrix';
import { UserPermissionDetailDto } from '../dtos/user.dtos';
import { UserReader } from '../services/user.reader';

/** `PUT /users/{id}/permissions` — thay toàn bộ quyền riêng (Sys_UserActivity) của một tài khoản. Có hiệu lực ngay. */
export class UpdateUserPermissionsCommand extends Command<UserPermissionDetailDto> {
  /** Lấy từ route. */
  id!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ActivityPermissionInput)
  activities!: ActivityPermissionInput[];
}

@CommandHandler(UpdateUserPermissionsCommand)
export class UpdateUserPermissionsCommandHandler implements ICommandHandler<
  UpdateUserPermissionsCommand,
  UserPermissionDetailDto
> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly permissionService: IPermissionService,
  ) {}

  async execute(command: UpdateUserPermissionsCommand): Promise<UserPermissionDetailDto> {
    await UserReader.ensureExists(this.unitOfWork, command.id);
    await PermissionMatrix.ensureActivitiesExist(this.unitOfWork, command.activities);

    await this.unitOfWork.executeInTransaction(async () => {
      const existing = await this.unitOfWork.repository('sysUserActivity').findMany({
        where: { userId: command.id },
        select: { id: true, activityId: true, c: true, r: true, u: true, d: true },
      });
      await PermissionMatrix.apply(existing, command.activities, {
        create: (activityId, flags) =>
          this.unitOfWork.repository('sysUserActivity').create({ data: { userId: command.id, activityId, ...flags } }),
        update: (id, flags) => this.unitOfWork.repository('sysUserActivity').update({ where: { id }, data: flags }),
        remove: (ids) => this.unitOfWork.repository('sysUserActivity').deleteMany({ where: { id: { in: ids } } }),
      });
    });
    this.permissionService.invalidate(command.id);

    return UserReader.getPermissions(this.unitOfWork, this.permissionService, command.id);
  }
}
