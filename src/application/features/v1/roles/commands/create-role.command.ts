import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { ActivityPermissionInput, RoleDetailDto } from '../dtos/role.dtos';
import { PermissionMatrix } from '../services/permission-matrix';
import { RoleDetailReader } from '../services/role-detail.reader';

/** Body chung của tạo / sửa role (tên, mô tả, ma trận quyền). */
export abstract class RoleInput extends Command<RoleDetailDto> {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string | null;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ActivityPermissionInput)
  activities!: ActivityPermissionInput[];
}

export class CreateRoleCommand extends RoleInput {}

@CommandHandler(CreateRoleCommand)
export class CreateRoleCommandHandler implements ICommandHandler<CreateRoleCommand, RoleDetailDto> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly permissionService: IPermissionService,
  ) {}

  async execute(command: CreateRoleCommand): Promise<RoleDetailDto> {
    await RoleDetailReader.ensureNameAvailable(this.unitOfWork, command.name);
    await PermissionMatrix.ensureActivitiesExist(this.unitOfWork, command.activities);

    const roleId = await this.unitOfWork.executeInTransaction(async () => {
      const role = await this.unitOfWork.repository('sysRole').create({
        data: { name: command.name.trim(), description: command.description?.trim() || null },
        select: { id: true },
      });
      await PermissionMatrix.apply([], command.activities, {
        create: (activityId, flags) =>
          this.unitOfWork.repository('sysRoleActivity').create({ data: { roleId: role.id, activityId, ...flags } }),
        update: (id, flags) => this.unitOfWork.repository('sysRoleActivity').update({ where: { id }, data: flags }),
        remove: (ids) => this.unitOfWork.repository('sysRoleActivity').deleteMany({ where: { id: { in: ids } } }),
      });
      return role.id;
    });

    this.permissionService.invalidateAll(); // quyền role đổi → ảnh hưởng mọi user có role này
    return RoleDetailReader.read(this.unitOfWork, roleId);
  }
}
