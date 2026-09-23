import { ApiLogSanitizer } from '../../../src/infrastructure/logging/api-log.sanitizer';

const options = {
  maxBodyLength: 32 * 1024,
  sensitiveFields: ['password', 'newPassword', 'currentPassword', 'accessToken', 'refreshToken', 'token'],
};

describe('ApiLogSanitizer', () => {
  it('masks sensitive fields case-insensitively, including nested objects and arrays', () => {
    const body = JSON.stringify({
      email: 'a@b.vn',
      Password: 'Secret@123',
      profile: { refreshToken: 'rt', name: 'An' },
      items: [{ token: 't1' }, { value: 1 }],
    });

    const result = JSON.parse(ApiLogSanitizer.sanitize(body, 'application/json', options)!);

    expect(result).toEqual({
      email: 'a@b.vn',
      Password: '***',
      profile: { refreshToken: '***', name: 'An' },
      items: [{ token: '***' }, { value: 1 }],
    });
  });

  it('masks JSON even when the content type is missing', () => {
    const result = ApiLogSanitizer.sanitize('{"newPassword":"x"}', undefined, options);
    expect(result).toBe('{"newPassword":"***"}');
  });

  it('keeps non-JSON bodies unchanged', () => {
    expect(ApiLogSanitizer.sanitize('password=abc', 'application/x-www-form-urlencoded', options)).toBe('password=abc');
    expect(ApiLogSanitizer.sanitize('{not json', 'application/json', options)).toBe('{not json');
  });

  it('returns null for an empty body', () => {
    expect(ApiLogSanitizer.sanitize('', 'application/json', options)).toBeNull();
    expect(ApiLogSanitizer.sanitize(null, 'application/json', options)).toBeNull();
  });

  it('truncates long bodies at maxBodyLength with a suffix', () => {
    const result = ApiLogSanitizer.sanitize('x'.repeat(100), 'text/plain', { ...options, maxBodyLength: 10 });
    expect(result).toBe('x'.repeat(10) + ApiLogSanitizer.truncatedSuffix);
  });

  it('masks before truncating so secrets never survive truncation', () => {
    const body = JSON.stringify({ password: 'S'.repeat(50), note: 'n'.repeat(50) });
    const result = ApiLogSanitizer.sanitize(body, 'application/json', { ...options, maxBodyLength: 30 })!;
    expect(result).not.toContain('SSSS');
    expect(result.endsWith(ApiLogSanitizer.truncatedSuffix)).toBe(true);
  });
});
