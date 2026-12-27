import { randomBytes } from 'node:crypto';
import {
  TotpService,
  base32Decode,
  base32Encode,
  computeTotpForStep,
  normalizeTotpCode,
} from './totp.service.js';
import { toAsciiDigits } from './phone.js';

// RFC 6238 secret: ASCII "12345678901234567890"
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890', 'ascii'));
const MFA_KEY = randomBytes(32).toString('base64');

describe('TotpService', () => {
  const originalKey = process.env.MFA_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.MFA_ENCRYPTION_KEY = MFA_KEY;
    process.env.OTP_HMAC_SECRET = 'unit_test_otp_hmac_secret_0123456789abcdef';
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.MFA_ENCRYPTION_KEY;
    else process.env.MFA_ENCRYPTION_KEY = originalKey;
  });

  it('round-trips base32 and matches RFC 6238 SHA-1 test vectors (6-digit modulo)', () => {
    expect(RFC_SECRET).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(base32Decode(RFC_SECRET).toString('ascii')).toBe('12345678901234567890');

    const vectors: Array<[number, string]> = [
      [59, '287082'],
      [1111111109, '081804'],
      [1111111111, '050471'],
      [1234567890, '005924'],
      [2000000000, '279037'],
      [20000000000, '353130'],
    ];
    for (const [timestampSeconds, expected6] of vectors) {
      const step = Math.floor(timestampSeconds / 30);
      const code = computeTotpForStep(RFC_SECRET, step);
      expect(code).toBe(expected6);
      expect(computeTotpForStep(RFC_SECRET, step)).toHaveLength(6);
    }
  });

  it('accepts codes within +/-1 step window and rejects codes outside it', () => {
    const service = new TotpService();
    const nowStep = 40_000_000;
    const nowMs = nowStep * 30_000;
    const codeAt = (offsetSteps: number) => computeTotpForStep(RFC_SECRET, nowStep + offsetSteps);

    expect(service.verifyCode(codeAt(0), RFC_SECRET, nowMs)).toBe(nowStep);
    expect(service.verifyCode(codeAt(-1), RFC_SECRET, nowMs)).toBe(nowStep - 1);
    expect(service.verifyCode(codeAt(1), RFC_SECRET, nowMs)).toBe(nowStep + 1);
    expect(service.verifyCode(codeAt(-2), RFC_SECRET, nowMs)).toBeNull();
    expect(service.verifyCode(codeAt(2), RFC_SECRET, nowMs)).toBeNull();
    expect(service.verifyCode('00000', RFC_SECRET, nowMs)).toBeNull();
  });

  it('normalizes Persian and Arabic digits for TOTP codes', () => {
    expect(normalizeTotpCode('۱۲۳۴۵۶')).toBe('123456');
    expect(normalizeTotpCode('١٢٣٤٥٦')).toBe('123456');
    expect(normalizeTotpCode('123-456')).toBe('123456');
    expect(normalizeTotpCode('۱۲۳۴۵')).toBeNull();
    expect(toAsciiDigits('۰۹۱۲۳۴۵۶۷۸۹')).toBe('09123456789');
  });

  it('encrypts TOTP secrets with AES-256-GCM and authenticates user binding (AAD)', () => {
    const service = new TotpService();
    const userId = '11111111-1111-4111-8111-111111111111';
    const otherUserId = '22222222-2222-4222-8222-222222222222';
    const envelope = service.encryptSecret(RFC_SECRET, userId);

    expect(envelope).not.toContain(RFC_SECRET);
    expect(envelope.startsWith('v1.')).toBe(true);
    expect(service.decryptSecret(envelope, userId)).toBe(RFC_SECRET);
    expect(() => service.decryptSecret(envelope, otherUserId)).toThrow();

    // Flip one byte in ciphertext portion.
    const parts = envelope.split('.');
    const cipherBytes = Buffer.from(parts[4], 'base64url');
    cipherBytes[0] ^= 0x01;
    parts[4] = cipherBytes.toString('base64url');
    expect(() => service.decryptSecret(parts.join('.'), userId)).toThrow();
  });

  it('hashes recovery codes deterministically with HMAC and never returns raw code', () => {
    const service = new TotpService();
    const h1 = service.hashRecoveryCode('ABCDE-FGHJK');
    const h2 = service.hashRecoveryCode('ABCDE-FGHJK');
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).not.toContain('ABCDE');
  });
});
