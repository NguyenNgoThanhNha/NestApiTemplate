import { ActivityType } from '../../../domain/enums/activity-type.enum';

export interface ParsedPermission {
  activityCode: string;
  type: ActivityType;
}

const TYPE_BY_CHAR: Record<string, ActivityType> = {
  C: ActivityType.Create,
  R: ActivityType.Read,
  U: ActivityType.Update,
  D: ActivityType.Delete,
};

const CHAR_BY_TYPE: Record<ActivityType, string> = {
  [ActivityType.Create]: 'C',
  [ActivityType.Read]: 'R',
  [ActivityType.Update]: 'U',
  [ActivityType.Delete]: 'D',
};

/** Chuỗi quyền dạng "TICKET:C"; nhiều quyền OR nhau bằng "|" — "USER:R|ROLE:R" (giống PermissionKey .NET). */
export const PermissionKey = {
  format(activityCode: string, type: ActivityType): string {
    return `${activityCode}:${PermissionKey.toChar(type)}`;
  },

  toChar(type: ActivityType): string {
    const c = CHAR_BY_TYPE[type];
    if (!c) throw new RangeError(`ActivityType không hợp lệ: ${String(type)}`);
    return c;
  },

  /** Trả `undefined` nếu sai định dạng (CODE:C|R|U|D). Mã activity được đổi sang chữ hoa. */
  tryParse(key: string): ParsedPermission | undefined {
    const index = key.indexOf(':');
    if (index < 0) return undefined;
    const code = key.slice(0, index).trim();
    const flag = key.slice(index + 1).trim();
    if (code.length === 0 || flag.length !== 1) return undefined;
    const type = TYPE_BY_CHAR[flag.toUpperCase()];
    return type ? { activityCode: code.toUpperCase(), type } : undefined;
  },

  /** "USER:R|ROLE:R" → danh sách OR. Ném lỗi nếu có phần tử sai định dạng (lỗi lập trình, phát hiện lúc khởi động). */
  parseAnyOf(keys: string): ParsedPermission[] {
    const parts = keys
      .split('|')
      .map((k) => k.trim())
      .filter((k) => k.length > 0);
    if (parts.length === 0) throw new Error(`Permission key rỗng: '${keys}'`);
    return parts.map((k) => {
      const parsed = PermissionKey.tryParse(k);
      if (!parsed) throw new Error(`Permission key không hợp lệ: '${k}' (dạng CODE:C|R|U|D)`);
      return parsed;
    });
  },
};
