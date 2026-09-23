import { PermissionKey } from '../../../src/application/common/security/permission-key';
import { ActivityType } from '../../../src/domain/enums/activity-type.enum';
import { HasPermission, PERMISSIONS_METADATA } from '../../../src/api/decorators/has-permission.decorator';
import { ConstActivity } from '../../../src/domain/constants/const-activity';

describe('PermissionKey', () => {
  it.each([
    ['TICKET:C', 'TICKET', ActivityType.Create],
    ['user:r', 'USER', ActivityType.Read],
    [' ROLE : u ', 'ROLE', ActivityType.Update],
    ['API_LOG:D', 'API_LOG', ActivityType.Delete],
  ])('parses %p', (key, code, type) => {
    expect(PermissionKey.tryParse(key)).toEqual({ activityCode: code, type });
  });

  it.each(['TICKET', 'TICKET:X', ':C', 'TICKET:CR', ''])('rejects %p', (key) => {
    expect(PermissionKey.tryParse(key)).toBeUndefined();
  });

  it('formats activity + type', () => {
    expect(PermissionKey.format('ROLE', ActivityType.Delete)).toBe('ROLE:D');
  });

  it('parses an OR list', () => {
    expect(PermissionKey.parseAnyOf('USER:R|ROLE:R')).toEqual([
      { activityCode: 'USER', type: ActivityType.Read },
      { activityCode: 'ROLE', type: ActivityType.Read },
    ]);
  });

  it('throws on an invalid key inside an OR list (fail fast at startup)', () => {
    expect(() => PermissionKey.parseAnyOf('USER:R|ROLE')).toThrow(/không hợp lệ/);
  });
});

describe('@HasPermission', () => {
  it('stacks requirements (AND) and keeps OR groups', () => {
    class Target {
      @HasPermission('USER:R|ROLE:R')
      @HasPermission(ConstActivity.role, ActivityType.Create)
      handler() {}
    }
    const requirements: unknown = Reflect.getMetadata(PERMISSIONS_METADATA, Target.prototype.handler);
    expect(requirements).toEqual([
      [{ activityCode: 'ROLE', type: ActivityType.Create }],
      [
        { activityCode: 'USER', type: ActivityType.Read },
        { activityCode: 'ROLE', type: ActivityType.Read },
      ],
    ]);
  });
});
