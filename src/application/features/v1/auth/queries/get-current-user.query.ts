import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '../../../../common/exceptions/app.exceptions';
import { ICurrentUser } from '../../../../common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { CurrentUserDto } from '../dtos/auth.dtos';
import { CurrentUserDtoFactory } from '../services/current-user-dto.factory';

/** `GET /auth/me` — user + roles + quyền hiệu lực (FE dùng để ẩn/hiện chức năng). */
export class GetCurrentUserQuery extends Query<CurrentUserDto> {}

@QueryHandler(GetCurrentUserQuery)
export class GetCurrentUserQueryHandler implements IQueryHandler<GetCurrentUserQuery, CurrentUserDto> {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly currentUser: ICurrentUser,
    private readonly userDtoFactory: CurrentUserDtoFactory,
  ) {}

  async execute(): Promise<CurrentUserDto> {
    const userId = this.currentUser.userId;
    const user = await this.unitOfWork
      .repository('sysAccount')
      .findFirst({ where: { id: userId }, select: { id: true, email: true, fullName: true } });
    if (!user) throw new NotFoundException('User', userId);
    return this.userDtoFactory.create(user);
  }
}
