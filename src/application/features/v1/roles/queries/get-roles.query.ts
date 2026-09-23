import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { isAdminRole } from '../../../../../domain/sys/role.rules';
import { RoleDto } from '../dtos/role.dtos';

export class GetRolesQuery extends Query<RoleDto[]> {}

@QueryHandler(GetRolesQuery)
export class GetRolesQueryHandler implements IQueryHandler<GetRolesQuery, RoleDto[]> {
  constructor(private readonly unitOfWork: IUnitOfWork) {}

  async execute(): Promise<RoleDto[]> {
    const roles = await this.unitOfWork.repository('sysRole').findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, description: true, roleType: true, _count: { select: { userRoles: true } } },
    });
    // Admin lên đầu, sau đó theo tên (giống .NET).
    return roles
      .map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        isAdmin: isAdminRole(r),
        userCount: r._count.userRoles,
      }))
      .sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin));
  }
}
