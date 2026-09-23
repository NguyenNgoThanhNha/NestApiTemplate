import { TokenHasher } from '../../../src/application/common/security/token-hasher';
import { PasswordHasher } from '../../../src/infrastructure/security/password-hasher';

describe('PasswordHasher (ASP.NET Core Identity V3 compatible)', () => {
  const hasher = new PasswordHasher();

  it('verifies its own hashes', async () => {
    const hash = await hasher.hash('Secret@123');
    expect(await hasher.verify(hash, 'Secret@123')).toBe(true);
    expect(await hasher.verify(hash, 'secret@123')).toBe(false);
  });

  it('writes the V3 header (0x01, HMACSHA512, 100000 iterations, 16-byte salt)', async () => {
    const bytes = Buffer.from(await hasher.hash('x'), 'base64');
    expect(bytes[0]).toBe(0x01);
    expect(bytes.readUInt32BE(1)).toBe(2);
    expect(bytes.readUInt32BE(5)).toBe(100_000);
    expect(bytes.readUInt32BE(9)).toBe(16);
    expect(bytes.length).toBe(13 + 16 + 32);
  });

  it('verifies a hash produced by the .NET template (PasswordHasher<T>, .NET 10)', async () => {
    const dotnetHash = 'AQAAAAIAAYagAAAAEK0mcdi/uqWpjekvwSO0JXME7FpfVgSMDslj1ZXPyo7FvY1z2tJPh/FxceSi5TO34g==';
    expect(await hasher.verify(dotnetHash, 'Agent@123')).toBe(true);
    expect(await hasher.verify(dotnetHash, 'Agent@124')).toBe(false);
  });

  it('rejects empty or malformed hashes', async () => {
    expect(await hasher.verify('', 'x')).toBe(false);
    expect(await hasher.verify('AQ==', 'x')).toBe(false);
  });
});

describe('TokenHasher', () => {
  it('produces upper-case SHA-256 hex like Convert.ToHexString', () => {
    expect(TokenHasher.hash('abc')).toBe('BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD');
  });
});
