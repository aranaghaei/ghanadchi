import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { decodeAes256Key } from '../../../infrastructure/config/env.validation.js';
import { toAsciiDigits } from './phone.js';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const TOTP_STEP_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const TOTP_WINDOW = 1;
const KEY_VERSION = 'v1';

export function base32Encode(input: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(encoded: string): Buffer {
  const clean = encoded.toUpperCase().replace(/[\s=-]/g, '');
  if (!/^[A-Z2-7]+$/.test(clean)) throw new Error('Invalid base32 input');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index < 0) throw new Error('Invalid base32 character');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function normalizeTotpCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const digits = toAsciiDigits(input).replace(/[\s-]/g, '');
  return /^\d{6}$/.test(digits) ? digits : null;
}

export function computeTotpForStep(secretBase32: string, step: number): string {
  const secret = base32Decode(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', secret).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0');
}

export function computeTotp(secretBase32: string, timestampMs = Date.now()): string {
  return computeTotpForStep(secretBase32, Math.floor(timestampMs / 1000 / TOTP_STEP_SECONDS));
}

@Injectable()
export class TotpService {
  private readonly logger = new Logger(TotpService.name);
  private cachedDevKey: Buffer | null = null;

  constructor(@Optional() private readonly config?: ConfigService) {}

  private resolveKey(): Buffer {
    const raw =
      this.config?.get<string>('MFA_ENCRYPTION_KEY') ?? process.env.MFA_ENCRYPTION_KEY;
    if (raw && raw.trim()) {
      const decoded = decodeAes256Key(raw);
      if (!decoded) throw new Error('MFA_ENCRYPTION_KEY is invalid (expected 32-byte key).');
      return decoded;
    }
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MFA_ENCRYPTION_KEY is required in production.');
    }
    if (!this.cachedDevKey) {
      this.cachedDevKey = createHash('sha256')
        .update('ghanadchi-dev-only-mfa-key-change-in-production')
        .digest();
      this.logger.warn(
        'MFA_ENCRYPTION_KEY is not set; using an ephemeral development-only derivation. Set MFA_ENCRYPTION_KEY in .env for persistent local MFA secrets.',
      );
    }
    return this.cachedDevKey;
  }

  generateSecret(): string {
    return base32Encode(randomBytes(20));
  }

  buildOtpAuthUri(secretBase32: string, accountLabel: string, issuer = 'Ghanadchi'): string {
    const safeAccount = accountLabel.slice(0, 120);
    const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(safeAccount)}`;
    const params = new URLSearchParams({
      secret: secretBase32,
      issuer,
      algorithm: 'SHA1',
      digits: String(TOTP_DIGITS),
      period: String(TOTP_STEP_SECONDS),
    });
    return `otpauth://totp/${label}?${params.toString()}`;
  }

  /** Returns the matched time step or null when code does not verify. */
  verifyCode(
    codeInput: unknown,
    secretBase32: string,
    timestampMs = Date.now(),
    window = TOTP_WINDOW,
  ): number | null {
    const code = normalizeTotpCode(codeInput);
    if (!code) return null;
    const currentStep = Math.floor(timestampMs / 1000 / TOTP_STEP_SECONDS);
    const expected = Buffer.from(code, 'utf8');
    let matched: number | null = null;
    for (let delta = -window; delta <= window; delta += 1) {
      const step = currentStep + delta;
      if (step < 0) continue;
      const candidate = Buffer.from(computeTotpForStep(secretBase32, step), 'utf8');
      if (timingSafeEqual(expected, candidate)) {
        // Do not short-circuit on position so comparison timing is symmetric.
        matched = step;
      }
    }
    return matched;
  }

  encryptSecret(secretBase32: string, userId: string): string {
    const key = this.resolveKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(`ghanadchi-totp:${KEY_VERSION}:${userId}`, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(secretBase32, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const keyId = createHash('sha256').update(key).digest('hex').slice(0, 8);
    return [
      KEY_VERSION,
      keyId,
      iv.toString('base64url'),
      tag.toString('base64url'),
      encrypted.toString('base64url'),
    ].join('.');
  }

  decryptSecret(envelope: string, userId: string): string {
    const parts = envelope.split('.');
    if (parts.length !== 5 || parts[0] !== KEY_VERSION) {
      throw new Error('Unsupported TOTP ciphertext envelope.');
    }
    const key = this.resolveKey();
    const keyId = createHash('sha256').update(key).digest('hex').slice(0, 8);
    if (!timingSafeEqual(Buffer.from(parts[1]), Buffer.from(keyId))) {
      throw new Error('TOTP encryption key mismatch.');
    }
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(parts[2], 'base64url'));
    decipher.setAAD(Buffer.from(`ghanadchi-totp:${KEY_VERSION}:${userId}`, 'utf8'));
    decipher.setAuthTag(Buffer.from(parts[3], 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(parts[4], 'base64url')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  }

  hashRecoveryCode(code: string): string {
    const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const hmacSecret =
      this.config?.get<string>('OTP_HMAC_SECRET') ?? process.env.OTP_HMAC_SECRET ?? '';
    if (!hmacSecret || hmacSecret.length < 32) {
      throw new Error('OTP_HMAC_SECRET is required for recovery code hashing.');
    }
    return createHmac('sha256', hmacSecret)
      .update(`mfa-recovery:${normalized}`)
      .digest('hex');
  }
}
