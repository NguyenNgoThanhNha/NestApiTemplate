import { ValidationException } from '../../../../common/exceptions/app.exceptions';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { PermissionFlags } from '../../../../common/security/effective-permissions';
import { ActivityPermissionDto, ActivityPermissionInput } from '../dtos/role.dtos';

export interface PermissionRow extends PermissionFlags {
  id: string;
  activityId: string;
}

export interface PermissionMatrixWriter {
  create(activityId: string, flags: PermissionFlags): Promise<unknown>;
  update(id: string, flags: PermissionFlags): Promise<unknown>;
  /** Xóa (mềm) các dòng không còn quyền nào. */
  remove(ids: string[]): Promise<unknown>;
}

/**
 * Ghi ma trận Activity × C/R/U/D — dùng chung cho quyền của role (Sys_RoleActivity) và quyền riêng của user
 * (Sys_UserActivity). Gọi bên trong `executeInTransaction`.
 */
export const PermissionMatrix = {
  /** Đồng bộ `existing` theo `inputs`: cập nhật cờ, thêm dòng mới, xóa mềm dòng không còn quyền nào. */
  async apply(
    existing: PermissionRow[],
    inputs: ActivityPermissionInput[],
    writer: PermissionMatrixWriter,
  ): Promise<void> {
    const wanted = new Map<string, PermissionFlags>();
    for (const i of inputs) {
      const flags = { c: i.c, r: i.r, u: i.u, d: i.d };
      if (PermissionFlags.any(flags)) wanted.set(i.activityId.toLowerCase(), flags);
      else wanted.delete(i.activityId.toLowerCase());
    }
    const byActivity = new Map(existing.map((e) => [e.activityId.toLowerCase(), e]));

    for (const [activityId, flags] of wanted) {
      const row = byActivity.get(activityId);
      if (!row) await writer.create(activityId, flags);
      else if (row.c !== flags.c || row.r !== flags.r || row.u !== flags.u || row.d !== flags.d) {
        await writer.update(row.id, flags);
      }
    }

    const removed = existing.filter((e) => !wanted.has(e.activityId.toLowerCase())).map((e) => e.id);
    if (removed.length > 0) await writer.remove(removed);
  },

  /** Ném ValidationException('activities') nếu có activityId không tồn tại. */
  async ensureActivitiesExist(unitOfWork: IUnitOfWork, inputs: ActivityPermissionInput[]): Promise<void> {
    const ids = [...new Set(inputs.map((i) => i.activityId.toLowerCase()))];
    if (ids.length === 0) return;
    const count = await unitOfWork.repository('sysActivity').count({ where: { id: { in: ids } } });
    if (count !== ids.length) throw new ValidationException('activities', 'Có activity không tồn tại.');
  },

  async toDtos(
    unitOfWork: IUnitOfWork,
    rows: Array<PermissionFlags & { activityId: string }>,
  ): Promise<ActivityPermissionDto[]> {
    if (rows.length === 0) return [];
    const activities = await unitOfWork.repository('sysActivity').findMany({
      where: { id: { in: rows.map((r) => r.activityId) } },
      select: { id: true, code: true, name: true },
    });
    const byId = new Map(activities.map((a) => [a.id.toLowerCase(), a]));
    return rows
      .filter((r) => byId.has(r.activityId.toLowerCase()))
      .map((r) => {
        const a = byId.get(r.activityId.toLowerCase())!;
        return { activityId: a.id, code: a.code, name: a.name, c: r.c, r: r.r, u: r.u, d: r.d };
      })
      .sort((x, y) => x.code.localeCompare(y.code));
  },
};
