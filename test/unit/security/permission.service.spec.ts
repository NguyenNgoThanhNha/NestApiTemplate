import { EffectivePermissions, PermissionFlags } from '../../../src/application/common/security/effective-permissions';
import { ConstActivity } from '../../../src/domain/constants/const-activity';
import { ConstRole } from '../../../src/domain/constants/const-role';
import { ActivityType } from '../../../src/domain/enums/activity-type.enum';
import {
  PermissionCache,
  PermissionCacheVersion,
  PermissionService,
} from '../../../src/infrastructure/security/permission.service';
import { InMemoryUnitOfWork } from '../support/in-memory-db';
import { TestData } from '../support/test-data';

/** Logic gộp quyền 6 bảng: Admin toàn quyền; OR(quyền role, quyền riêng); tài khoản khóa không có quyền. */
describe('PermissionService', () => {
  let uow: InMemoryUnitOfWork;
  let data: TestData;
  let act: Record<string, string>;

  const createService = (version = new PermissionCacheVersion()) =>
    new PermissionService(uow, new PermissionCache(), version, uow.store.clock, {
      permissionCacheMinutes: 10,
    } as never);

  beforeEach(async () => {
    uow = new InMemoryUnitOfWork();
    data = new TestData(uow);
    act = await data.seedActivities();
  });

  it('merges role and per-user permissions with OR', async () => {
    const editor = await data.addRole('Editor', null, [[act[ConstActivity.role], 'CR']]);
    const userId = await data.addUser('u@x.vn', true, editor);
    await data.grantUser(userId, act[ConstActivity.role], 'U');

    const effective = await createService().getEffective(userId);

    expect(effective.has(ConstActivity.role, ActivityType.Create)).toBe(true);
    expect(effective.has(ConstActivity.role, ActivityType.Update)).toBe(true); // từ quyền riêng
    expect(effective.has(ConstActivity.role, ActivityType.Delete)).toBe(false);
    expect(effective.has(ConstActivity.apiLog, ActivityType.Read)).toBe(false);
    expect(effective.isAdmin).toBe(false);
    expect(effective.roles).toEqual(['Editor']);
  });

  it('merges permissions of several roles with OR', async () => {
    const a = await data.addRole('A', null, [[act[ConstActivity.user], 'R']]);
    const b = await data.addRole('B', null, [[act[ConstActivity.user], 'U']]);
    const userId = await data.addUser('ab@x.vn', true, a, b);

    const flags = (await createService().getEffective(userId)).flagsOf(ConstActivity.user);

    expect(flags).toEqual({ c: false, r: true, u: true, d: false });
  });

  it('gives the Admin role every permission', async () => {
    const admin = await data.addRole(ConstRole.admin, ConstRole.adminRoleType);
    const userId = await data.addUser('admin@x.vn', true, admin);

    const effective = await createService().getEffective(userId);

    expect(effective.isAdmin).toBe(true);
    for (const def of ConstActivity.all) expect(effective.has(def.code, ActivityType.Delete)).toBe(true);
  });

  it('gives an inactive account nothing, even with the Admin role', async () => {
    const admin = await data.addRole(ConstRole.admin, ConstRole.adminRoleType);
    const userId = await data.addUser('locked@x.vn', false, admin);

    const effective = await createService().getEffective(userId);

    expect(effective.has(ConstActivity.role, ActivityType.Read)).toBe(false);
  });

  it('ignores a soft-deleted user-role link', async () => {
    const qa = await data.addRole('QA', null, [[act[ConstActivity.apiLog], 'R']]);
    const userId = await data.addUser('qa@x.vn', true, qa);
    await uow.repository('sysUserRole').deleteMany({ where: { userId } }); // → xóa mềm

    const effective = await createService().getEffective(userId);

    expect(effective.has(ConstActivity.apiLog, ActivityType.Read)).toBe(false);
    expect(effective.roles).toEqual([]);
  });

  it('ignores a soft-deleted per-user permission and a soft-deleted role', async () => {
    const qa = await data.addRole('QA', null, [[act[ConstActivity.apiLog], 'R']]);
    const userId = await data.addUser('qa2@x.vn', true, qa);
    await data.grantUser(userId, act[ConstActivity.user], 'R');
    await uow.repository('sysUserActivity').deleteMany({ where: { userId } });
    await uow.repository('sysRole').delete({ where: { id: qa } });

    const effective = await createService().getEffective(userId);

    expect(effective.has(ConstActivity.user, ActivityType.Read)).toBe(false);
    expect(effective.has(ConstActivity.apiLog, ActivityType.Read)).toBe(false);
  });

  it('keeps serving the cached result until invalidateAll()', async () => {
    const viewer = await data.addRole('Viewer', null, [[act[ConstActivity.apiLog], 'R']]);
    const userId = await data.addUser('v@x.vn', true, viewer);
    const service = createService();
    expect((await service.getEffective(userId)).has(ConstActivity.apiLog, ActivityType.Read)).toBe(true);

    await uow.repository('sysRoleActivity').updateMany({ where: { roleId: viewer }, data: { r: false } });
    expect((await service.getEffective(userId)).has(ConstActivity.apiLog, ActivityType.Read)).toBe(true); // còn cache

    service.invalidateAll();
    expect((await service.getEffective(userId)).has(ConstActivity.apiLog, ActivityType.Read)).toBe(false);
  });

  it('recomputes a single user after invalidate(userId)', async () => {
    const userId = await data.addUser('solo@x.vn', true);
    const service = createService();
    expect((await service.getEffective(userId)).has(ConstActivity.user, ActivityType.Read)).toBe(false);

    await data.grantUser(userId, act[ConstActivity.user], 'R');
    service.invalidate(userId);

    expect((await service.getEffective(userId)).has(ConstActivity.user, ActivityType.Read)).toBe(true);
  });

  it('expires the cache after the configured duration', async () => {
    const userId = await data.addUser('ttl@x.vn', true);
    const service = createService();
    await service.getEffective(userId);
    await data.grantUser(userId, act[ConstActivity.user], 'R');

    uow.store.clock.advance(11 * 60_000);

    expect((await service.getEffective(userId)).has(ConstActivity.user, ActivityType.Read)).toBe(true);
  });
});

describe('EffectivePermissions', () => {
  it('requires an active account', () => {
    const flags = { [ConstActivity.role]: PermissionFlags.all };
    expect(new EffectivePermissions('u', true, false, [], flags).has(ConstActivity.role, ActivityType.Delete)).toBe(
      true,
    );
    expect(new EffectivePermissions('u', false, true, [], flags).has(ConstActivity.role, ActivityType.Read)).toBe(
      false,
    );
  });

  it('matches activity codes case-insensitively', () => {
    const effective = new EffectivePermissions('u', true, false, [], {
      ticket: { c: true, r: false, u: false, d: false },
    });
    expect(effective.has('TICKET', ActivityType.Create)).toBe(true);
    expect(effective.has('Ticket', ActivityType.Read)).toBe(false);
  });
});
