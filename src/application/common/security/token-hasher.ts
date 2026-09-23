import { createHash } from 'node:crypto';

/**
 * Chỉ lưu hash SHA-256 của refresh/reset token trong DB, không lưu bản gốc.
 * Hex CHỮ HOA — trùng `Convert.ToHexString(SHA256.HashData(...))` của .NET để hai stack dùng chung DB.
 */
export const TokenHasher = {
  hash(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex').toUpperCase();
  },
};
