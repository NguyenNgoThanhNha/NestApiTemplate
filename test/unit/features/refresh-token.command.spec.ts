import { plainToInstance } from 'class-transformer';
import { UnauthorizedException } from '../../../src/application/common/exceptions/app.exceptions';
import type { IJwtTokenService, TokenSubject } from '../../../src/application/common/interfaces/services.interface';
import { EffectivePermissions } from '../../../src/application/common/security/effective-permissions';
import { TokenHasher } from '../../../src/application/common/security/token-hasher';
import {
  RefreshTokenCommand,
  RefreshTokenCommandHandler,
} from '../../../src/application/features/v1/auth/commands/refresh-token.command';
import { AuthTokenIssuer } from '../../../src/application/features/v1/auth/services/auth-token-issuer.service';
import { CurrentUserDtoFactory } from '../../../src/application/features/v1/auth/services/current-user-dto.factory';
import { InMemoryUnitOfWork } from '../support/in-memory-db';
import { TestData } from '../support/test-data';

class FakeJwt implements IJwtTokenService {
  private counter = 0;
  readonly refreshTokenLifetimeMs = 7 * 24 * 3600 * 1000;
  createAccessToken(user: TokenSubject) {
    return { token: `access-${user.id}-${++this.counter}`, expiresAt: new Date('2026-01-01T00:15:00.000Z') };
  }
  generateSecureToken() {
    return `refresh-${++this.counter}`;
  }
}

describe('RefreshTokenCommandHandler (rotation + reuse detection)', () => {
  let uow: InMemoryUnitOfWork;
  let handler: RefreshTokenCommandHandler;
  let issuer: AuthTokenIssuer;
  let userId: string;

  const refresh = (token: string) => handler.execute(plainToInstance(RefreshTokenCommand, { refreshToken: token }));

  beforeEach(async () => {
    uow = new InMemoryUnitOfWork();
    userId = await new TestData(uow).addUser('r@x.vn', true);
    issuer = new AuthTokenIssuer(new FakeJwt(), uow, uow.store.clock);
    const permissions = {
      getEffective: jest.fn(async (id: string) => EffectivePermissions.none(id)),
      invalidate: jest.fn(),
      invalidateAll: jest.fn(),
    };
    handler = new RefreshTokenCommandHandler(uow, issuer, new CurrentUserDtoFactory(permissions), uow.store.clock);
  });

  it('rotates: returns a new refresh token and revokes the old one', async () => {
    const first = await issuer.issue({ id: userId, email: 'r@x.vn', fullName: 'R' });

    const result = await refresh(first.refreshToken);

    expect(result.refreshToken).not.toBe(first.refreshToken);
    const old = uow.store.rows('SysRefreshToken').find((t) => t.tokenHash === TokenHasher.hash(first.refreshToken))!;
    expect(old.revokedAt).toEqual(uow.store.clock.now());
    expect(old.replacedByTokenHash).toBe(TokenHasher.hash(result.refreshToken));
  });

  it('revokes every session when a revoked token is reused', async () => {
    const first = await issuer.issue({ id: userId, email: 'r@x.vn', fullName: 'R' });
    const rotated = await refresh(first.refreshToken);

    await expect(refresh(first.refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(refresh(rotated.refreshToken)).rejects.toThrow('Refresh token đã bị thu hồi.');
    expect(uow.store.rows('SysRefreshToken').every((t) => t.revokedAt !== null)).toBe(true);
  });

  it('rejects expired tokens and unknown tokens', async () => {
    const first = await issuer.issue({ id: userId, email: 'r@x.vn', fullName: 'R' });
    uow.store.clock.advance(8 * 24 * 3600 * 1000);

    await expect(refresh(first.refreshToken)).rejects.toThrow('Refresh token đã hết hạn.');
    await expect(refresh('does-not-exist')).rejects.toThrow('Refresh token không hợp lệ.');
  });
});
