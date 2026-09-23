import { registerAs } from '@nestjs/config';
import { envInt, envString } from './env';

/** ≈ JwtOptions (.NET). `JWT_KEY` tối thiểu 32 ký tự — app từ chối khởi động nếu ngắn hơn (RULES.md §7.3). */
export const jwtConfig = registerAs('jwt', () => {
  const key = envString('JWT_KEY');
  if (key.length < 32) {
    throw new Error('JWT_KEY phải dài tối thiểu 32 ký tự (đặt qua biến môi trường / secret store, không commit).');
  }
  return {
    issuer: envString('JWT_ISSUER', 'nest-api-template'),
    audience: envString('JWT_AUDIENCE', 'nest-api-template-web'),
    key,
    accessTokenMinutes: envInt('JWT_ACCESS_TOKEN_MINUTES', 15),
    refreshTokenDays: envInt('JWT_REFRESH_TOKEN_DAYS', 7),
  };
});
