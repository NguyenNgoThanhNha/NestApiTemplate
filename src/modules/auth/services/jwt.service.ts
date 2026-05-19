import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';

/** Domain email gắn vào claim JWT (giống .NET JwtUtils) */
const DOMAIN_MAIL = '@vietnamairlines.com';

/** Payload refresh token lưu kèm metadata thời gian / IP */
export interface RefreshTokenPayload {
  token: string;
  createTime: Date;
  expires: Date;
  createdByIp: string;
}

/**
 * Sinh và ký JWT — migrate từ `Common.Authorization.Utils.JwtUtils`.
 *
 * Access token: 14 ngày | Refresh token: 15 ngày | Thuật toán HS512.
 */
@Injectable()
export class JwtTokenService {
  constructor(
    private readonly jwt: NestJwtService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Tạo **access token** đưa vào header `Authorization: Bearer ...`.
   *
   * Claims chính: `Id` (userId), `UDID`, `UserName`, `name`, `email`, `jti` (unique mỗi lần cấp).
   *
   * @param udid Mã thiết bị từ header `X_DEVICE_UDID`
   */
  generateToken(userId: string, fullName: string, udid: string, userName: string): string {
    return this.jwt.sign(
      {
        Id: userId,
        UDID: udid,
        sub: userName,
        name: fullName,
        email: `${userName}${DOMAIN_MAIL}`,
        UserName: userName,
        jti: randomUUID(),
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

  /**
   * Tạo **refresh token** — chuỗi JWT lưu trong bảng `SysDevice.RefreshToken`.
   *
   * Client gửi lại khi gọi `refresh-access-token`; server rotate token mới sau mỗi lần refresh.
   *
   * @param ipAddress IP client lúc tạo token (dùng validate khi refresh)
   */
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
        jti: randomUUID(),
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
}
