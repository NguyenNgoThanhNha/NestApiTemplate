/** Băm mật khẩu (PBKDF2, bất đồng bộ — không chặn event loop). */
export abstract class IPasswordHasher {
  abstract hash(password: string): Promise<string>;
  abstract verify(passwordHash: string, password: string): Promise<boolean>;
}

export interface AccessToken {
  token: string;
  expiresAt: Date;
}

export interface TokenSubject {
  id: string;
  email: string;
  fullName: string;
}

export abstract class IJwtTokenService {
  /** Access token chỉ chứa định danh (sub, email, name) — RULES.md §5.6. */
  abstract createAccessToken(user: TokenSubject): AccessToken;
  /** Chuỗi ngẫu nhiên an toàn (refresh token / reset token). */
  abstract generateSecureToken(): string;
  abstract get refreshTokenLifetimeMs(): number;
}

export abstract class IEmailSender {
  abstract send(to: string, subject: string, htmlBody: string): Promise<void>;
}

export abstract class IFileStorage {
  /** Trả về đường dẫn lưu trữ tương đối. */
  abstract save(content: Buffer, fileName: string, folder: string): Promise<string>;
  abstract openRead(storagePath: string): Promise<Buffer>;
}
