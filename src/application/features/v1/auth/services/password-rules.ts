import { applyDecorators } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength, MinLength, ValidateBy } from 'class-validator';

/**
 * Regex có tên constraint riêng — nhiều `@Matches` trên cùng field dùng chung key "matches" nên class-validator
 * chỉ giữ lại message cuối cùng.
 */
function MatchesRule(name: string, pattern: RegExp, message: string): PropertyDecorator {
  return ValidateBy({
    name,
    validator: {
      validate: (value: unknown) => typeof value === 'string' && pattern.test(value),
      defaultMessage: () => message,
    },
  });
}

/** Quy tắc mật khẩu mạnh (giống PasswordRules.StrongPassword của .NET). */
export function StrongPassword(): PropertyDecorator {
  return applyDecorators(
    IsString({ message: 'Mật khẩu là bắt buộc.' }),
    IsNotEmpty({ message: 'Mật khẩu là bắt buộc.' }),
    MinLength(8, { message: 'Mật khẩu tối thiểu 8 ký tự.' }),
    MaxLength(100, { message: 'Mật khẩu tối đa 100 ký tự.' }),
    MatchesRule('passwordUppercase', /[A-Z]/, 'Mật khẩu phải có ít nhất 1 chữ hoa.'),
    MatchesRule('passwordLowercase', /[a-z]/, 'Mật khẩu phải có ít nhất 1 chữ thường.'),
    MatchesRule('passwordDigit', /[0-9]/, 'Mật khẩu phải có ít nhất 1 chữ số.'),
  );
}
