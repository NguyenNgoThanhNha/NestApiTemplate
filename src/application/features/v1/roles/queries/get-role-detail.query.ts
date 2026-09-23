import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { RoleDetailDto } from '../dtos/role.dtos';
import { RoleDetailReader } from '../services/role-detail.reader';

export class GetRoleDetailQuery extends Query<RoleDetailDto> {
  constructor(readonly id: string) {
    super();
  }
}

@QueryHandler(GetRoleDetailQuery)
export class GetRoleDetailQueryHandler implements IQueryHandler<GetRoleDetailQuery, RoleDetailDto> {
  constructor(private readonly unitOfWork: IUnitOfWork) {}

  execute(query: GetRoleDetailQuery): Promise<RoleDetailDto> {
    return RoleDetailReader.read(this.unitOfWork, query.id);
  }
}
