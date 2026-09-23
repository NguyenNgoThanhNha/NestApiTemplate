import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { UserPermissionDetailDto } from '../dtos/user.dtos';
import { UserReader } from '../services/user.reader';

export class GetUserPermissionsQuery extends Query<UserPermissionDetailDto> {
  constructor(readonly userId: string) {
    super();
  }
}

@QueryHandler(GetUserPermissionsQuery)
export class GetUserPermissionsQueryHandler implements IQueryHandler<GetUserPermissionsQuery, UserPermissionDetailDto> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly permissionService: IPermissionService,
  ) {}

  execute(query: GetUserPermissionsQuery): Promise<UserPermissionDetailDto> {
    return UserReader.getPermissions(this.unitOfWork, this.permissionService, query.userId);
  }
}
