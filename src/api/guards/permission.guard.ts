import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ForbiddenException, UnauthorizedException } from '../../application/common/exceptions/app.exceptions';
import { ICurrentUser } from '../../application/common/interfaces/current-user.interface';
import { PERMISSIONS_METADATA, type PermissionRequirements } from '../decorators/has-permission.decorator';
import { IS_PUBLIC_METADATA } from '../decorators/public.decorator';

/**
 * Guard toàn cục kiểm tra `@HasPermission` (≈ PermissionPolicyProvider + PermissionAuthorizationHandler .NET).
 * Quyền tra qua ICurrentUser → IPermissionService (cache) — JWT không chứa quyền.
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly currentUser: ICurrentUser,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const targets = [context.getClass(), context.getHandler()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_METADATA, targets)) return true;

    const requirements = this.reflector.getAllAndMerge<PermissionRequirements>(PERMISSIONS_METADATA, targets);
    if (!requirements || requirements.length === 0) return true;
    if (!this.currentUser.isAuthenticated) throw new UnauthorizedException();

    const permissions = await this.currentUser.getPermissions();
    const allowed = requirements.every((anyOf) => anyOf.some((p) => permissions.has(p.activityCode, p.type)));
    if (!allowed) throw new ForbiddenException();
    return true;
  }
}
