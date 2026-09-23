import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { IPermissionService } from '../../application/common/interfaces/current-user.interface';
import { IUnitOfWork } from '../../application/common/interfaces/unit-of-work.interface';
import { EffectivePermissions, PermissionFlags } from '../../application/common/security/effective-permissions';
import { securityConfig } from '../../config/security.config';
import { Clock } from '../../domain/common/clock';
import { ConstCacheKey } from '../../domain/constants/const-common';
import { ConstRole } from '../../domain/constants/const-role';

/** Version của cache quyền — tăng lên để vô hiệu toàn bộ cache (khi sửa quyền role). */
@Injectable()
export class PermissionCacheVersion {
  private current = 0;

  get value(): number {
    return this.current;
  }

  increment(): void {
    this.current++;
  }
}

/**
 * Cache trong bộ nhớ có TTL (≈ IMemoryCache). Chạy nhiều instance thì thay bằng Redis — interface
 * IPermissionService giữ nguyên.
 */
@Injectable()
export class PermissionCache {
  private readonly entries = new Map<string, { value: EffectivePermissions; expiresAt: number }>();

  get(key: string, now: number): EffectivePermissions | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: EffectivePermissions, expiresAt: number): void {
    if (this.entries.size > 10_000) this.purge(Date.now());
    this.entries.set(key, { value, expiresAt });
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  private purge(now: number): void {
    for (const [key, entry] of this.entries) if (entry.expiresAt <= now) this.entries.delete(key);
    if (this.entries.size > 10_000) this.entries.clear();
  }
}

/**
 * Tính quyền hiệu lực từ 6 bảng (giữ logic GetPermissionOfUser của template):
 * role Admin (RoleType = 1) → toàn quyền; ngược lại C/R/U/D = OR(quyền các role, quyền riêng);
 * tài khoản không active → không có quyền. Kết quả cache 10 phút (PERMISSION_CACHE_MINUTES).
 */
@Injectable()
export class PermissionService extends IPermissionService {
  constructor(
    private readonly unitOfWork: IUnitOfWork,
    private readonly cache: PermissionCache,
    private readonly version: PermissionCacheVersion,
    private readonly clock: Clock,
    @Inject(securityConfig.KEY) private readonly options: ConfigType<typeof securityConfig>,
  ) {
    super();
  }

  async getEffective(userId: string): Promise<EffectivePermissions> {
    const key = ConstCacheKey.userPermission(userId, this.version.value);
    const now = this.clock.now().getTime();
    const cached = this.cache.get(key, now);
    if (cached) return cached;

    const result = await this.compute(userId);
    this.cache.set(key, result, now + this.options.permissionCacheMinutes * 60_000);
    return result;
  }

  invalidate(userId: string): void {
    this.cache.delete(ConstCacheKey.userPermission(userId, this.version.value));
  }

  invalidateAll(): void {
    this.version.increment();
  }

  private async compute(userId: string): Promise<EffectivePermissions> {
    const account = await this.unitOfWork
      .repository('sysAccount')
      .findFirst({ where: { id: userId }, select: { isActive: true } });
    if (!account) return EffectivePermissions.none(userId);

    // `role: {}` → extension thêm role.isDeleted = false (to-one không tự lọc trong select).
    const roles = await this.unitOfWork.repository('sysUserRole').findMany({
      where: { userId, role: {} },
      select: { role: { select: { name: true, roleType: true } } },
    });
    const isAdmin = roles.some((r) => r.role.roleType === ConstRole.adminRoleType);
    const roleNames = roles.map((r) => r.role.name).sort((a, b) => a.localeCompare(b));

    const activities = new Map<string, PermissionFlags>();
    if (isAdmin) {
      const codes = await this.unitOfWork.repository('sysActivity').findMany({ select: { code: true } });
      for (const { code } of codes) activities.set(code, PermissionFlags.all);
    } else {
      const select = { c: true, r: true, u: true, d: true, activity: { select: { code: true } } } as const;
      const [fromRoles, fromUser] = await Promise.all([
        this.unitOfWork.repository('sysRoleActivity').findMany({
          where: { role: { userRoles: { some: { userId } } }, activity: {} },
          select,
        }),
        this.unitOfWork.repository('sysUserActivity').findMany({ where: { userId, activity: {} }, select }),
      ]);
      for (const p of [...fromRoles, ...fromUser]) {
        const code = p.activity.code.toUpperCase();
        const flags: PermissionFlags = { c: p.c, r: p.r, u: p.u, d: p.d };
        const existing = activities.get(code);
        activities.set(code, existing ? PermissionFlags.or(existing, flags) : flags);
      }
    }

    return new EffectivePermissions(userId, account.isActive, isAdmin, roleNames, activities);
  }
}
