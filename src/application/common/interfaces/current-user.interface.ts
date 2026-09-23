import type { EffectivePermissions } from '../security/effective-permissions';
import type { ActivityType } from '../../../domain/enums/activity-type.enum';

/** User của request hiện tại (đọc định danh từ JWT). Quyền tra qua IPermissionService (có cache). */
export abstract class ICurrentUser {
  abstract get isAuthenticated(): boolean;
  /** Ném UnauthorizedException nếu chưa đăng nhập. */
  abstract get userId(): string;
  abstract get userIdOrNull(): string | null;
  abstract get userName(): string | null;
  abstract get email(): string | null;
  abstract getPermissions(): Promise<EffectivePermissions>;
  abstract hasPermission(activityCode: string, type: ActivityType): Promise<boolean>;
}

export abstract class IPermissionService {
  /** Quyền hiệu lực = Admin → toàn quyền; ngược lại OR(quyền các role, quyền riêng). Có cache. */
  abstract getEffective(userId: string): Promise<EffectivePermissions>;
  /** Gọi khi đổi role / quyền riêng / trạng thái của một user. */
  abstract invalidate(userId: string): void;
  /** Gọi khi sửa quyền của role (ảnh hưởng nhiều user). */
  abstract invalidateAll(): void;
}
