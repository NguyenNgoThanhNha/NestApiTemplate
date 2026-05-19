import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import { v4 as uuidv4 } from 'uuid';

const DOMAIN_MAIL = '@vietnamairlines.com';

export interface RefreshTokenPayload {
  token: string;
  createTime: Date;
  expires: Date;
  createdByIp: string;
}

@Injectable()
export class JwtTokenService {
  constructor(
    private readonly jwt: NestJwtService,
    private readonly config: ConfigService,
  ) {}

  generateToken(userId: string, fullName: string, udid: string, userName: string): string {
    return this.jwt.sign(
      {
        Id: userId,
        UDID: udid,
        sub: userName,
        name: fullName,
        email: `${userName}${DOMAIN_MAIL}`,
        UserName: userName,
        jti: uuidv4(),
      },
      {
        secret: this.config.get<string>('strJwt.key'),
        issuer: this.config.get<string>('strJwt.issuer'),
        audience: this.config.get<string>('strJwt.audience'),
        expiresIn: '14d',
        algorithm: 'HS512',
      },
    );
  }

  generateRefreshToken(
    userId: string,
    fullName: string,
    userName: string,
    udid: string,
    ipAddress: string,
  ): RefreshTokenPayload {
    const createTime = new Date();
    const expires = new Date();
    expires.setDate(expires.getDate() + 15);

    const token = this.jwt.sign(
      {
        Id: userId,
        UDID: udid,
        sub: userName,
        name: fullName,
        email: `${userName}${DOMAIN_MAIL}`,
        jti: uuidv4(),
      },
      {
        secret: this.config.get<string>('strJwt.key'),
        issuer: this.config.get<string>('strJwt.issuer'),
        audience: this.config.get<string>('strJwt.audience'),
        expiresIn: '15d',
        algorithm: 'HS512',
      },
    );

    return { token, createTime, expires, createdByIp: ipAddress };
  }

  validateToken(token: string): string | null {
    try {
      const payload = this.jwt.verify<{ Id?: string }>(token, {
        secret: this.config.get<string>('strJwt.key'),
        issuer: this.config.get<string>('strJwt.issuer'),
        audience: this.config.get<string>('strJwt.audience'),
      });
      return payload.Id ?? null;
    } catch {
      return null;
    }
  }
}
