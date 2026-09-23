import { applyWriteAudit, softDeleteData, type AuditActor } from '../../../src/persistence/extensions/audit-fields';
import { filterProjection, withNotDeleted } from '../../../src/persistence/extensions/soft-delete-filter';

const actor: AuditActor = { userId: 'u-1', userName: 'Tester', now: new Date('2026-02-03T04:05:06.000Z') };

describe('audit (≈ AuditSaveChangesInterceptor)', () => {
  it('fills Created* on create without overwriting explicit values', () => {
    expect(applyWriteAudit('SysRole', 'create', { name: 'A' }, actor)).toEqual({
      name: 'A',
      createdDate: actor.now,
      createdById: 'u-1',
      createdName: 'Tester',
    });
    const explicit = new Date('2020-01-01T00:00:00.000Z');
    expect(applyWriteAudit('SysRole', 'create', { name: 'A', createdDate: explicit }, actor)).toMatchObject({
      createdDate: explicit,
    });
  });

  it('always sets Updated* on update', () => {
    expect(applyWriteAudit('SysRole', 'update', { name: 'B', updater: 'someone' }, actor)).toEqual({
      name: 'B',
      updatedDate: actor.now,
      updatedById: 'u-1',
      updater: 'Tester',
    });
  });

  it('audits nested creates and turns nested deletes into soft deletes', () => {
    const data = applyWriteAudit(
      'SysAccount',
      'update',
      { userRoles: { create: [{ roleId: 'r1' }], deleteMany: { roleId: 'r2' } } },
      actor,
    ) as { userRoles: Record<string, unknown> };

    expect(data.userRoles.create).toEqual([
      { roleId: 'r1', createdDate: actor.now, createdById: 'u-1', createdName: 'Tester' },
    ]);
    expect(data.userRoles.deleteMany).toBeUndefined();
    expect(data.userRoles.updateMany).toEqual([{ where: { roleId: 'r2' }, data: softDeleteData(actor) }]);
  });

  it('leaves Sys_LogApi (no BaseEntity columns) untouched', () => {
    expect(applyWriteAudit('SysLogApi', 'create', { url: '/x' }, actor)).toEqual({ url: '/x' });
  });
});

describe('soft-delete filter (≈ global query filter !IsDeleted)', () => {
  it('adds isDeleted = false at the top level', () => {
    expect(withNotDeleted('SysRole', { name: 'A' })).toEqual({ name: 'A', isDeleted: false });
    expect(withNotDeleted('SysRole', undefined)).toEqual({ isDeleted: false });
  });

  it('respects an explicit isDeleted (≈ IgnoreQueryFilters)', () => {
    expect(withNotDeleted('SysRole', { isDeleted: true })).toEqual({ isDeleted: true });
  });

  it('filters relation filters (some / every / to-one)', () => {
    expect(withNotDeleted('SysAccount', { userRoles: { some: { role: { roleType: 1 } } } })).toEqual({
      isDeleted: false,
      userRoles: { some: { isDeleted: false, role: { roleType: 1, isDeleted: false } } },
    });
    expect(withNotDeleted('SysRole', { userRoles: { every: { userId: 'x' } } })).toEqual({
      isDeleted: false,
      userRoles: { every: { OR: [{ isDeleted: true }, { userId: 'x' }] } },
    });
  });

  it('filters to-many relations in select / include / _count', () => {
    expect(
      filterProjection('SysRole', { id: true, userRoles: true, _count: { select: { roleActivities: true } } }),
    ).toEqual({
      id: true,
      userRoles: { where: { isDeleted: false } },
      _count: { select: { roleActivities: { where: { isDeleted: false } } } },
    });
  });

  it('does not touch models without IsDeleted', () => {
    expect(withNotDeleted('SysLogApi', { traceId: 't' })).toEqual({ traceId: 't' });
  });
});
