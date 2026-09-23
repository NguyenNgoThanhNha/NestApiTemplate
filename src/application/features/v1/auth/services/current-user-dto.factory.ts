import { Injectable } from '@nestjs/common';
import { IPermissionService } from '../../../../common/interfaces/current-user.interface';
import { PermissionFlags } from '../../../../common/security/effective-permissions';
import { AuthResponse, CurrentUserDto } from '../dtos/auth.dtos';
import type { IssuedTokens } from './auth-token-issuer.service';

export interface AccountIdentity {
  id: string;
  email: string;
  fullName: string;
}

/** Dựng CurrentUserDto (user + roles + quyền hiệu lực) cho login / refresh / me. */
@Injectable()
export class CurrentUserDtoFactory {
  constructor(private readonly permissions: IPermissionService) {}

  async create(user: AccountIdentity): Promise<CurrentUserDto> {
    const effective = await this.permissions.getEffective(user.id);
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isAdmin: effective.isAdmin,
      roles: [...effective.roles],
      permissions: effective.activities
        .filter(([, flags]) => PermissionFlags.any(flags))
        .map(([code, f]) => ({ code, c: f.c, r: f.r, u: f.u, d: f.d })),
    };
  }

  async createAuthResponse(user: AccountIdentity, tokens: IssuedTokens): Promise<AuthResponse> {
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      user: await this.create(user),
    };
  }
}
