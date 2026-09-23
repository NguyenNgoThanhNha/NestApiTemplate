import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { ICurrentUser, IPermissionService } from '../../application/common/interfaces/current-user.interface';
import { UnauthorizedException } from '../../application/common/exceptions/app.exceptions';
import { EffectivePermissions } from '../../application/common/security/effective-permissions';
import { ActivityType } from '../../domain/enums/activity-type.enum';
import { CLS_PERMISSIONS, CLS_USER, type AppClsStore, type RequestUser } from '../../persistence/request-context';

/**
 * User của request hiện tại — đọc định danh mà JwtAuthGuard đặt vào CLS. Quyền lấy qua IPermissionService
 * (cache) và nhớ trong phạm vi request.
 */
@Injectable()
export class CurrentUserService extends ICurrentUser {
  constructor(
    private readonly cls: ClsService<AppClsStore>,
    private readonly permissionService: IPermissionService,
  ) {
    super();
  }

  private get user(): RequestUser | undefined {
    return this.cls.isActive() ? this.cls.get(CLS_USER) : undefined;
  }

  get isAuthenticated(): boolean {
    return this.user !== undefined;
  }

  get userIdOrNull(): string | null {
    return this.user?.id ?? null;
  }

  get userId(): string {
    const id = this.user?.id;
    if (!id) throw new UnauthorizedException();
    return id;
  }

  get userName(): string | null {
    return this.user?.name ?? null;
  }

  get email(): string | null {
    return this.user?.email ?? null;
  }

  async getPermissions(): Promise<EffectivePermissions> {
    const user = this.user;
    if (!user) return EffectivePermissions.none('');
    const cached: unknown = this.cls.get(CLS_PERMISSIONS);
    if (cached instanceof EffectivePermissions && cached.userId === user.id) return cached;
    const permissions = await this.permissionService.getEffective(user.id);
    this.cls.set(CLS_PERMISSIONS, permissions);
    return permissions;
  }

  async hasPermission(activityCode: string, type: ActivityType): Promise<boolean> {
    return (await this.getPermissions()).has(activityCode, type);
  }
}
