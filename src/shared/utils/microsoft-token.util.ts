import { MicrosoftAccessTokenPayload } from '../response-model/common/login.response';

/**
 * Giải mã payload JWT access token từ Microsoft (không verify chữ ký — chỉ đọc claims).
 * Tương đương `Utils.DecodeMicrosoftAccessToken` (.NET dùng JwtSecurityTokenHandler).
 *
 * Email thường nằm ở claim `upn`, `unique_name` hoặc `preferred_username`.
 *
 * @param accessToken Chuỗi JWT từ Microsoft token endpoint
 */
export function decodeMicrosoftAccessToken(accessToken: string): MicrosoftAccessTokenPayload {
  const parts = accessToken.split('.');
  if (parts.length < 2) {
    throw new Error('Invalid Microsoft access token');
  }
  const payload = JSON.parse(
    Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'),
  ) as Record<string, unknown>;

  const iat = payload.iat as number | undefined;
  const exp = payload.exp as number | undefined;

  return {
    audience: Array.isArray(payload.aud) ? (payload.aud[0] as string) : (payload.aud as string),
    issuer: payload.iss as string,
    issuedAt: iat ? new Date(iat * 1000) : undefined,
    expiresAt: exp ? new Date(exp * 1000) : undefined,
    scope: payload.scp as string,
    name: payload.name as string,
    givenName: payload.given_name as string,
    familyName: payload.family_name as string,
    email: (payload.upn ?? payload.unique_name ?? payload.preferred_username) as string,
    objectId: payload.oid as string,
    tenantId: payload.tid as string,
    ipAddress: payload.ipaddr as string,
  };
}
