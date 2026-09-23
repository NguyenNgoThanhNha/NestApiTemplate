import { plainToInstance } from 'class-transformer';
import { ConflictException, ValidationException } from '../../../src/application/common/exceptions/app.exceptions';
import { IPermissionService } from '../../../src/application/common/interfaces/current-user.interface';
import {
  CreateRoleCommand,
  CreateRoleCommandHandler,
} from '../../../src/application/features/v1/roles/commands/create-role.command';
import {
  UpdateRoleCommand,
  UpdateRoleCommandHandler,
} from '../../../src/application/features/v1/roles/commands/update-role.command';
import { ConstActivity } from '../../../src/domain/constants/const-activity';
import { ConstRole } from '../../../src/domain/constants/const-role';
import { InMemoryUnitOfWork } from '../support/in-memory-db';
import { TestData } from '../support/test-data';

describe('CreateRoleCommandHandler', () => {
  let uow: InMemoryUnitOfWork;
  let act: Record<string, string>;
  let permissionService: jest.Mocked<IPermissionService>;
  let handler: CreateRoleCommandHandler;

  const command = (body: object) => plainToInstance(CreateRoleCommand, body);

  beforeEach(async () => {
    uow = new InMemoryUnitOfWork();
    act = await new TestData(uow).seedActivities();
    uow.store.user = { id: '11111111-1111-1111-1111-111111111111', name: 'Admin Tester' };
    permissionService = { getEffective: jest.fn(), invalidate: jest.fn(), invalidateAll: jest.fn() };
    handler = new CreateRoleCommandHandler(uow, permissionService);
  });

  it('creates the role with its permission matrix, skipping rows without any flag', async () => {
    const result = await handler.execute(
      command({
        name: '  Editor ',
        description: 'Biên tập',
        activities: [
          { activityId: act[ConstActivity.role], c: true, r: true, u: false, d: false },
          { activityId: act[ConstActivity.user], c: false, r: false, u: false, d: false },
        ],
      }),
    );

    expect(result).toMatchObject({ name: 'Editor', description: 'Biên tập', isAdmin: false, userCount: 0 });
    expect(result.activities).toEqual([
      expect.objectContaining({ code: ConstActivity.role, c: true, r: true, u: false, d: false }),
    ]);
    expect(uow.store.rows('SysRoleActivity')).toHaveLength(1);
  });

  it('fills audit columns from the current user (no manual assignment in the handler)', async () => {
    const result = await handler.execute(command({ name: 'Auditor', activities: [] }));

    const row = uow.store.rows('SysRole').find((r) => r.id === result.id)!;
    expect(row).toMatchObject({
      createdById: '11111111-1111-1111-1111-111111111111',
      createdName: 'Admin Tester',
      createdDate: uow.store.clock.now(),
      isDeleted: false,
    });
  });

  it('invalidates every cached permission after saving', async () => {
    await handler.execute(command({ name: 'Viewer', activities: [] }));
    expect(permissionService.invalidateAll).toHaveBeenCalledTimes(1);
  });

  it('rejects a duplicate name with a camelCase validation error', async () => {
    await handler.execute(command({ name: 'Dup', activities: [] }));

    await expect(handler.execute(command({ name: 'Dup', activities: [] }))).rejects.toMatchObject({
      errors: { name: ['Tên role đã tồn tại.'] },
    });
  });

  it('allows reusing the name of a soft-deleted role (filtered unique index)', async () => {
    const first = await handler.execute(command({ name: 'Temp', activities: [] }));
    await uow.repository('sysRole').delete({ where: { id: first.id } });

    await expect(handler.execute(command({ name: 'Temp', activities: [] }))).resolves.toMatchObject({ name: 'Temp' });
  });

  it('rejects unknown activity ids', async () => {
    const promise = handler.execute(
      command({
        name: 'Bad',
        activities: [{ activityId: '99999999-9999-9999-9999-999999999999', c: true, r: false, u: false, d: false }],
      }),
    );
    await expect(promise).rejects.toBeInstanceOf(ValidationException);
    await expect(promise).rejects.toMatchObject({ errors: { activities: ['Có activity không tồn tại.'] } });
  });
});

describe('UpdateRoleCommandHandler', () => {
  it('refuses to edit the Admin role', async () => {
    const uow = new InMemoryUnitOfWork();
    const adminId = await new TestData(uow).addRole(ConstRole.admin, ConstRole.adminRoleType);
    const handler = new UpdateRoleCommandHandler(uow, {
      getEffective: jest.fn(),
      invalidate: jest.fn(),
      invalidateAll: jest.fn(),
    });
    const command = Object.assign(plainToInstance(UpdateRoleCommand, { name: 'Hacked', activities: [] }), {
      id: adminId,
    });

    await expect(handler.execute(command)).rejects.toBeInstanceOf(ConflictException);
  });
});
