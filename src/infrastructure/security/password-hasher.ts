import { Injectable } from '@nestjs/common';
import { pbkdf2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { IPasswordHasher } from '../../application/common/interfaces/services.interface';

const pbkdf2Async = promisify(pbkdf2);

const PRF_BY_ID: Record<number, string> = { 0: 'sha1', 1: 'sha256', 2: 'sha512' };

/**
 * PBKDF2, định dạng tương thích **ASP.NET Core Identity `PasswordHasher` V3** (mặc định .NET 7+:
 * HMAC-SHA512, 100.000 vòng, salt 128-bit, subkey 256-bit, base64) — hash do template .NET tạo đăng nhập
 * được ở template Nest và ngược lại (dùng chung bảng Sys_Account).
 *
 * Layout V3: 0x01 | prf (uint32 BE) | iterCount (uint32 BE) | saltLength (uint32 BE) | salt | subkey.
 * Verify hỗ trợ thêm V2 (0x00: HMAC-SHA1, 1.000 vòng) của Identity cũ.
 */
@Injectable()
export class PasswordHasher extends IPasswordHasher {
  static readonly iterations = 100_000;
  private static readonly saltLength = 16;
  private static readonly subkeyLength = 32;
  private static readonly prfSha512 = 2;

  async hash(password: string): Promise<string> {
    const salt = randomBytes(PasswordHasher.saltLength);
    const subkey = await pbkdf2Async(password, salt, PasswordHasher.iterations, PasswordHasher.subkeyLength, 'sha512');
    const header = Buffer.alloc(13);
    header.writeUInt8(0x01, 0);
    header.writeUInt32BE(PasswordHasher.prfSha512, 1);
    header.writeUInt32BE(PasswordHasher.iterations, 5);
    header.writeUInt32BE(salt.length, 9);
    return Buffer.concat([header, salt, subkey]).toString('base64');
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    if (!passwordHash) return false;
    let decoded: Buffer;
    try {
      decoded = Buffer.from(passwordHash, 'base64');
    } catch {
      return false;
    }
    if (decoded.length === 0) return false;

    switch (decoded[0]) {
      case 0x00:
        return this.verifyV2(decoded, password);
      case 0x01:
        return this.verifyV3(decoded, password);
      default:
        return false;
    }
  }

  private async verifyV2(decoded: Buffer, password: string): Promise<boolean> {
    if (decoded.length !== 1 + 16 + 32) return false;
    const salt = decoded.subarray(1, 17);
    const expected = decoded.subarray(17);
    return safeEqual(await pbkdf2Async(password, salt, 1000, 32, 'sha1'), expected);
  }

  private async verifyV3(decoded: Buffer, password: string): Promise<boolean> {
    if (decoded.length < 13) return false;
    const prf = PRF_BY_ID[decoded.readUInt32BE(1)];
    const iterations = decoded.readUInt32BE(5);
    const saltLength = decoded.readUInt32BE(9);
    if (!prf || saltLength < 16 || decoded.length < 13 + saltLength + 16) return false;
    const salt = decoded.subarray(13, 13 + saltLength);
    const expected = decoded.subarray(13 + saltLength);
    return safeEqual(await pbkdf2Async(password, salt, iterations, expected.length, prf), expected);
  }
}

function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}
