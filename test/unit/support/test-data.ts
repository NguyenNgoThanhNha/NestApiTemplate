import { ConstActivity } from '../../../src/domain/constants/const-activity';
import { InMemoryUnitOfWork } from './in-memory-db';

type Flags = string; // 'CRUD'

/** Dữ liệu mẫu cho unit test (≈ helper của TestDb .NET). Ghi qua delegate nên có audit + xóa mềm như thật. */
export class TestData {
  constructor(readonly uow: InMemoryUnitOfWork) {}

  async seedActivities(): Promise<Record<string, string>> {
    const ids: Record<string, string> = {};
    for (const def of ConstActivity.all) {
      const a = await this.uow.repository('sysActivity').create({ data: { code: def.code, name: def.name } });
      ids[def.code] = a.id;
    }
    return ids;
  }

  async addRole(
    name: string,
    roleType: number | null = null,
    permissions: Array<[string, Flags]> = [],
  ): Promise<string> {
    const role = await this.uow.repository('sysRole').create({ data: { name, roleType } });
    for (const [activityId, flags] of permissions) {
      await this.uow.repository('sysRoleActivity').create({
        data: {
          roleId: role.id,
          activityId,
          c: flags.includes('C'),
          r: flags.includes('R'),
          u: flags.includes('U'),
          d: flags.includes('D'),
        },
      });
    }
    return role.id;
  }

  async addUser(email: string, isActive: boolean, ...roleIds: string[]): Promise<string> {
    const user = await this.uow
      .repository('sysAccount')
      .create({ data: { email, fullName: email, passwordHash: 'x', isActive } });
    for (const roleId of roleIds) {
      await this.uow.repository('sysUserRole').create({ data: { userId: user.id, roleId } });
    }
    return user.id;
  }

  async grantUser(userId: string, activityId: string, flags: Flags): Promise<void> {
    await this.uow.repository('sysUserActivity').create({
      data: {
        userId,
        activityId,
        c: flags.includes('C'),
        r: flags.includes('R'),
        u: flags.includes('U'),
        d: flags.includes('D'),
      },
    });
  }
}
