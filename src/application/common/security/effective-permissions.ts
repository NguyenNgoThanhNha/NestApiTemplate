import { ActivityType } from '../../../domain/enums/activity-type.enum';

export interface PermissionFlags {
  c: boolean;
  r: boolean;
  u: boolean;
  d: boolean;
}

export const PermissionFlags = {
  all: Object.freeze({ c: true, r: true, u: true, d: true }) as PermissionFlags,
  none: Object.freeze({ c: false, r: false, u: false, d: false }) as PermissionFlags,

  allows(flags: PermissionFlags, type: ActivityType): boolean {
    switch (type) {
      case ActivityType.Create:
        return flags.c;
      case ActivityType.Read:
        return flags.r;
      case ActivityType.Update:
        return flags.u;
      case ActivityType.Delete:
        return flags.d;
      default:
        return false;
    }
  },

  any(flags: PermissionFlags): boolean {
    return flags.c || flags.r || flags.u || flags.d;
  },

  or(a: PermissionFlags, b: PermissionFlags): PermissionFlags {
    return { c: a.c || b.c, r: a.r || b.r, u: a.u || b.u, d: a.d || b.d };
  },
};

function isMap(value: unknown): value is ReadonlyMap<string, PermissionFlags> {
  return value instanceof Map;
}

/**
 * Quyền hiệu lực của một user (kết quả gộp 6 bảng):
 * - tài khoản không active → không có quyền nào,
 * - có role Admin → toàn quyền,
 * - ngược lại C/R/U/D = OR(quyền các role, quyền riêng).
 * Key activity so khớp không phân biệt hoa thường.
 */
export class EffectivePermissions {
  private readonly byCode: ReadonlyMap<string, PermissionFlags>;

  constructor(
    readonly userId: string,
    readonly isActive: boolean,
    readonly isAdmin: boolean,
    readonly roles: readonly string[],
    activities: ReadonlyMap<string, PermissionFlags> | Record<string, PermissionFlags>,
  ) {
    const entries: Array<[string, PermissionFlags]> = isMap(activities)
      ? Array.from(activities.entries())
      : Object.entries(activities);
    this.byCode = new Map(entries.map(([code, flags]) => [code.toUpperCase(), flags]));
  }

  static none(userId: string): EffectivePermissions {
    return new EffectivePermissions(userId, false, false, [], new Map());
  }

  /** Các activity có ít nhất một quyền, sắp theo mã. */
  get activities(): ReadonlyArray<[string, PermissionFlags]> {
    return [...this.byCode.entries()].sort(([a], [b]) => a.localeCompare(b));
  }

  flagsOf(activityCode: string): PermissionFlags | undefined {
    return this.byCode.get(activityCode.toUpperCase());
  }

  has(activityCode: string, type: ActivityType): boolean {
    if (!this.isActive) return false;
    if (this.isAdmin) return true;
    const flags = this.flagsOf(activityCode);
    return flags !== undefined && PermissionFlags.allows(flags, type);
  }
}
