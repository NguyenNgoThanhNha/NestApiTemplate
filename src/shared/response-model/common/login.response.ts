/** Model.ResponseModel.Common.LoginResponse */
export class LoginResponse {
  userId: string;
  private accessTokenValue?: string;
  private refreshTokenValue?: string;

  get accessToken(): string | undefined {
    return this.accessTokenValue;
  }

  get refreshToken(): string | undefined {
    return this.refreshTokenValue;
  }

  setToken(token: string) {
    this.accessTokenValue = token;
  }

  setRefreshToken(token: string) {
    this.refreshTokenValue = token;
  }

  toJSON() {
    return {
      userId: this.userId,
      accessToken: this.accessTokenValue,
      refreshToken: this.refreshTokenValue,
    };
  }
}

/** Model.ResponseModel.Common.RfTokenResponse */
export interface RfTokenResponse {
  token: string;
  createTime: Date;
  expires: Date;
  createdByIp: string;
}

/** Model.ResponseModel.Common.InfoGoogleResponse */
export interface InfoGoogleResponse {
  id: string;
  email: string;
  verified_email: boolean;
  name: string;
  given_name: string;
  family_name: string;
  picture: string;
}

/** Model.ResponseModel.Common.MicrosoftTokenResponse */
export interface MicrosoftTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  refresh_token?: string;
}

export interface MicrosoftAccessTokenPayload {
  audience?: string;
  issuer?: string;
  issuedAt?: Date;
  expiresAt?: Date;
  scope?: string;
  name?: string;
  givenName?: string;
  familyName?: string;
  email?: string;
  objectId?: string;
  tenantId?: string;
  ipAddress?: string;
}
