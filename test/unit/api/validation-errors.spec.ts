import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { toValidationErrors } from '../../../src/api/pipes/validation.pipe';
import { RegisterCommand } from '../../../src/application/features/v1/auth/commands/register.command';
import { UpdateUserPermissionsCommand } from '../../../src/application/features/v1/users/commands/update-user-permissions.command';

describe('toValidationErrors (ProblemDetails `errors`)', () => {
  it('keys errors by camelCase field name', async () => {
    const errors = await validate(
      plainToInstance(RegisterCommand, { email: 'not-an-email', password: 'weak', fullName: '' }),
    );

    const result = toValidationErrors(errors);

    expect(Object.keys(result).sort()).toEqual(['email', 'fullName', 'password']);
    expect(result.password).toEqual(
      expect.arrayContaining(['Mật khẩu tối thiểu 8 ký tự.', 'Mật khẩu phải có ít nhất 1 chữ hoa.']),
    );
  });

  it('uses a path for nested array items', async () => {
    const errors = await validate(
      plainToInstance(UpdateUserPermissionsCommand, {
        activities: [{ activityId: 'nope', c: true, r: 'yes', u: false, d: false }],
      }),
    );

    const result = toValidationErrors(errors);

    expect(Object.keys(result).sort()).toEqual(['activities[0].activityId', 'activities[0].r']);
  });
});
