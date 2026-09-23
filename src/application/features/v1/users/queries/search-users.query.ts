import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import type { Prisma } from '../../../../../generated/prisma/client';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { PagedQuery, PagedResult } from '../../../../common/models/paged';
import { UserListItemDto } from '../dtos/user.dtos';
import { UserReader, userListSelect } from '../services/user.reader';

/** `GET /users?search=&roleId=&page=&pageSize=` */
export class SearchUsersQuery extends PagedQuery<PagedResult<UserListItemDto>> {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsUUID('all')
  roleId?: string;
}

@QueryHandler(SearchUsersQuery)
export class SearchUsersQueryHandler implements IQueryHandler<SearchUsersQuery, PagedResult<UserListItemDto>> {
  constructor(private readonly unitOfWork: IUnitOfWork) {}

  execute(query: SearchUsersQuery): Promise<PagedResult<UserListItemDto>> {
    const where: Prisma.SysAccountWhereInput = {};
    const term = query.search?.trim();
    if (term) where.OR = [{ email: { contains: term } }, { fullName: { contains: term } }];
    if (query.roleId) where.userRoles = { some: { roleId: query.roleId } };

    const accounts = this.unitOfWork.repository('sysAccount');
    return PagedResult.create(
      query,
      () => accounts.count({ where }),
      async (skip, take) =>
        (
          await accounts.findMany({
            where,
            orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
            skip,
            take,
            select: userListSelect,
          })
        ).map((row) => UserReader.toDto(row)),
    );
  }
}
