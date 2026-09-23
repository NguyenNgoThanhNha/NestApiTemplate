import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { ActivityDto } from '../dtos/role.dtos';

export class GetActivitiesQuery extends Query<ActivityDto[]> {}

@QueryHandler(GetActivitiesQuery)
export class GetActivitiesQueryHandler implements IQueryHandler<GetActivitiesQuery, ActivityDto[]> {
  constructor(private readonly unitOfWork: IUnitOfWork) {}

  execute(): Promise<ActivityDto[]> {
    return this.unitOfWork.repository('sysActivity').findMany({
      orderBy: { code: 'asc' },
      select: { id: true, code: true, name: true, description: true },
    });
  }
}
