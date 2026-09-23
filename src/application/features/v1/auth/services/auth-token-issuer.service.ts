import { Injectable } from '@nestjs/common';
import { IJwtTokenService, TokenSubject } from '../../../../common/interfaces/services.interface';
import { IUnitOfWork } from '../../../../common/interfaces/unit-of-work.interface';
import { TokenHasher } from '../../../../common/security/token-hasher';
import { Clock } from '../../../../../domain/common/clock';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: Date;
  refreshTokenHash: string;
}

/** Tạo access + refresh token; refresh token lưu hash SHA-256 vào Sys_RefreshToken (trong transaction hiện tại nếu có). */
@Injectable()
export class AuthTokenIssuer {
  constructor(
    private readonly jwt: IJwtTokenService,
    private readonly unitOfWork: IUnitOfWork,
    private readonly clock: Clock,
  ) {}

  async issue(user: TokenSubject): Promise<IssuedTokens> {
    const now = this.clock.now();
    const access = this.jwt.createAccessToken(user);
    const refreshToken = this.jwt.generateSecureToken();
    const refreshTokenHash = TokenHasher.hash(refreshToken);

    await this.unitOfWork.repository('sysRefreshToken').create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt: new Date(now.getTime() + this.jwt.refreshTokenLifetimeMs),
      },
    });

    return { accessToken: access.token, refreshToken, accessTokenExpiresAt: access.expiresAt, refreshTokenHash };
  }
}
