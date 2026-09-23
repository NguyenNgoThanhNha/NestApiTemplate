import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, randomUUID } from 'node:crypto';
import { AccessToken, IJwtTokenService, TokenSubject } from '../../application/common/interfaces/services.interface';
import { jwtConfig } from '../../config/jwt.config';
import { Clock } from '../../domain/common/clock';

/** Claim trong access token — chỉ định danh (sub, email, name), KHÔNG có quyền (RULES.md §5.6). */
export interface AccessTokenClaims {
  sub: string;
  email: string;
  name: string;
  jti: string;
}

/** HS256, iss/aud/exp — giống JwtTokenService của .NET (cùng tên claim). */
@Injectable()
export class JwtTokenService extends IJwtTokenService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(jwtConfig.KEY) private readonly options: ConfigType<typeof jwtConfig>,
    private readonly clock: Clock,
  ) {
    super();
  }

  get refreshTokenLifetimeMs(): number {
    return this.options.refreshTokenDays * 24 * 60 * 60 * 1000;
  }

  createAccessToken(user: TokenSubject): AccessToken {
    const now = this.clock.now();
    const iat = Math.floor(now.getTime() / 1000);
    const lifetimeSeconds = this.options.accessTokenMinutes * 60;
    const claims: AccessTokenClaims & { iat: number; nbf: number } = {
      sub: user.id,
      email: user.email,
      name: user.fullName,
      jti: randomUUID().replace(/-/g, ''),
      iat,
      nbf: iat,
    };
    const token = this.jwt.sign(claims, {
      secret: this.options.key,
      algorithm: 'HS256',
      issuer: this.options.issuer,
      audience: this.options.audience,
      expiresIn: lifetimeSeconds,
    });
    return { token, expiresAt: new Date((iat + lifetimeSeconds) * 1000) };
  }

  /** Xác thực chữ ký, iss, aud, hạn (lệch đồng hồ 30s). Ném lỗi nếu không hợp lệ. */
  verify(token: string): AccessTokenClaims {
    return this.jwt.verify<AccessTokenClaims>(token, {
      secret: this.options.key,
      algorithms: ['HS256'],
      issuer: this.options.issuer,
      audience: this.options.audience,
      clockTolerance: 30,
    });
  }

  generateSecureToken(): string {
    return randomBytes(48).toString('base64url');
  }
}
