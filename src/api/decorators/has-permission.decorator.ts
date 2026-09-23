import { PermissionKey, type ParsedPermission } from '../../application/common/security/permission-key';
import { ActivityType } from '../../domain/enums/activity-type.enum';

export const PERMISSIONS_METADATA = 'app:permissions';

/** Mỗi phần tử là một yêu cầu (OR giữa các quyền bên trong); mọi yêu cầu phải thỏa (AND). */
export type PermissionRequirements = ParsedPermission[][];

/**
 * Yêu cầu quyền cho controller / action (≈ `[HasPermission]` .NET):
 *
 * ```ts
 * @HasPermission(ConstActivity.role, ActivityType.Create)   // ROLE:C
 * @HasPermission('USER:R|ROLE:R')                           // một trong các quyền (OR)
 * ```
 * Gắn nhiều lần (hoặc ở cả class lẫn method) thì phải thỏa TẤT CẢ. Key sai định dạng → lỗi ngay khi khởi động.
 */
export function HasPermission(activityCode: string, type: ActivityType): ClassDecorator & MethodDecorator;
export function HasPermission(anyOfPermissionKeys: string): ClassDecorator & MethodDecorator;
export function HasPermission(codeOrKeys: string, type?: ActivityType): ClassDecorator & MethodDecorator {
  const requirement: ParsedPermission[] =
    type !== undefined ? [{ activityCode: codeOrKeys.toUpperCase(), type }] : PermissionKey.parseAnyOf(codeOrKeys);

  return (target: object, _key?: string | symbol, descriptor?: PropertyDescriptor) => {
    const holder = (descriptor?.value ?? target) as object;
    const existing = (Reflect.getMetadata(PERMISSIONS_METADATA, holder) as PermissionRequirements | undefined) ?? [];
    Reflect.defineMetadata(PERMISSIONS_METADATA, [...existing, requirement], holder);
  };
}
