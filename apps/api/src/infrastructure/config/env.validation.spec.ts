import { randomBytes } from 'node:crypto';
import { validateEnvironment } from './env.validation.js';

const DATABASE_URL = 'postgresql://user:pass@localhost:5432/ghanadchi_test';
const OTP_SECRET = 'otp_test_hmac_secret_value_0123456789abcdef';
const MFA_KEY = randomBytes(32).toString('base64');

function devConfig(overrides: Record<string, unknown> = {}) {
  return { DATABASE_URL, ...overrides };
}

function prodConfig(overrides: Record<string, unknown> = {}) {
  return {
    NODE_ENV: 'production',
    DATABASE_URL,
    CORS_ORIGINS: 'https://ghanadchi.ir',
    ZARINPAL_MERCHANT_ID: 'aa03d05a-c304-11e5-9aad-000c295eb8fc',
    ZARINPAL_SANDBOX: 'false',
    ZARINPAL_CALLBACK_URL: 'https://api.ghanadchi.ir/api/v1/payments/zarinpal/callback',
    PUBLIC_WEB_URL: 'https://ghanadchi.ir',
    OTP_HMAC_SECRET: OTP_SECRET,
    MFA_ENCRYPTION_KEY: MFA_KEY,
    ...overrides,
  };
}

describe('validateEnvironment', () => {
  it('should apply development defaults', () => {
    const result = validateEnvironment(devConfig({}));

    expect(result.NODE_ENV).toBe('development');
    expect(result.PORT).toBe(4000);
    expect(result.CORS_ORIGINS).toBe('http://localhost:3000');
    expect(result.SESSION_IDLE_TTL_MINUTES).toBe(30);
    expect(result.SESSION_ABSOLUTE_TTL_HOURS).toBe(12);
    expect(result.SESSION_MAX_CONCURRENT).toBe(5);
    expect(result.STEP_UP_TTL_MINUTES).toBe(5);
  });

  it('requires DATABASE_URL to be present and a string', () => {
    expect(() => validateEnvironment({})).toThrow('Environment validation failed');
    expect(() => validateEnvironment({ DATABASE_URL: 123 })).toThrow('Environment validation failed');
  });

  it('should accept a valid environment configuration', () => {
    const result = validateEnvironment(prodConfig({ PORT: 4001 }));

    expect(result.NODE_ENV).toBe('production');
    expect(result.PORT).toBe(4001);
    expect(result.CORS_ORIGINS).toBe('https://ghanadchi.ir');
  });

  it('should accept PORT as a numeric environment string', () => {
    const result = validateEnvironment(devConfig({ PORT: '4001' }));

    expect(result.PORT).toBe(4001);
  });

  it('should reject an unsupported NODE_ENV', () => {
    expect(() =>
      validateEnvironment(devConfig({ NODE_ENV: 'staging' })),
    ).toThrow('Environment validation failed');
  });

  it('should reject an invalid PORT', () => {
    expect(() =>
      validateEnvironment(devConfig({ PORT: 70000 })),
    ).toThrow('Environment validation failed');
  });

  it('should reject malformed PORT strings', () => {
    for (const port of ['40x1', '4001.5', '', ' 4001']) {
      expect(() => validateEnvironment(devConfig({ PORT: port }))).toThrow(
        'Environment validation failed',
      );
    }
  });

  it('should reject unknown environment variables', () => {
    expect(() =>
      validateEnvironment(devConfig({ UNKNOWN_SETTING: 'value' })),
    ).toThrow('Environment validation failed');
  });

  it('should reject malformed CORS origins', () => {
    expect(() =>
      validateEnvironment(devConfig({
        CORS_ORIGINS: 'not-a-valid-origin',
      })),
    ).toThrow('Environment validation failed');
  });

  it('should reject production without explicit CORS origins', () => {
    expect(() =>
      validateEnvironment(prodConfig({
        CORS_ORIGINS: undefined,
      })),
    ).toThrow('Environment validation failed');
  });

  it('should reject HTTP origins in production', () => {
    expect(() => validateEnvironment(prodConfig({
      CORS_ORIGINS: 'http://ghanadchi.ir',
    }))).toThrow('production CORS origins must use HTTPS');
  });

  it('should accept multiple valid CORS origins', () => {
    const result = validateEnvironment(devConfig({
      CORS_ORIGINS: 'http://localhost:3000,https://ghanadchi.ir',
    }));

    expect(result.CORS_ORIGINS).toBe(
      'http://localhost:3000,https://ghanadchi.ir',
    );
  });

  it('accepts valid ZarinPal configuration in production', () => {
    const result = validateEnvironment(prodConfig());
    expect(result.ZARINPAL_SANDBOX).toBe('false');
  });

  it('rejects malformed ZarinPal merchant ids', () => {
    expect(() => validateEnvironment(devConfig({ ZARINPAL_MERCHANT_ID: 'not-a-uuid' })))
      .toThrow('Environment validation failed');
  });

  it('rejects production sandbox unless explicitly allowed', () => {
    expect(() => validateEnvironment(prodConfig({
      ZARINPAL_SANDBOX: 'true',
    }))).toThrow('sandbox is blocked in production');
  });

  it('rejects HTTP ZarinPal callback URLs in production', () => {
    expect(() => validateEnvironment(prodConfig({
      ZARINPAL_CALLBACK_URL: 'http://api.ghanadchi.ir/api/v1/payments/zarinpal/callback',
    }))).toThrow('ZARINPAL_CALLBACK_URL must be a valid absolute URL');
  });

  it('rejects production without OTP_HMAC_SECRET or MFA_ENCRYPTION_KEY', () => {
    expect(() => validateEnvironment(prodConfig({ OTP_HMAC_SECRET: undefined })))
      .toThrow('OTP_HMAC_SECRET');
    expect(() => validateEnvironment(prodConfig({ OTP_HMAC_SECRET: 'short' })))
      .toThrow('Environment validation failed');
    expect(() => validateEnvironment(prodConfig({ MFA_ENCRYPTION_KEY: undefined })))
      .toThrow('MFA_ENCRYPTION_KEY');
  });

  it('validates MFA_ENCRYPTION_KEY encoding, length and separation from OTP secret', () => {
    const hexKey = randomBytes(32).toString('hex');
    const base64UrlKey = randomBytes(32).toString('base64url');
    expect(validateEnvironment(devConfig({ MFA_ENCRYPTION_KEY: hexKey })).MFA_ENCRYPTION_KEY).toBe(hexKey);
    expect(validateEnvironment(devConfig({ MFA_ENCRYPTION_KEY: base64UrlKey })).MFA_ENCRYPTION_KEY).toBe(base64UrlKey);

    for (const bad of ['short', randomBytes(16).toString('base64'), randomBytes(31).toString('hex'), 'not base64!!']) {
      expect(() => validateEnvironment(devConfig({ MFA_ENCRYPTION_KEY: bad })))
        .toThrow('MFA_ENCRYPTION_KEY');
    }

    const sharedSecret = 'A'.repeat(32);
    expect(() => validateEnvironment(prodConfig({
      OTP_HMAC_SECRET: sharedSecret,
      MFA_ENCRYPTION_KEY: Buffer.from(sharedSecret, 'utf8').toString('base64'),
    }))).toThrow('must differ from OTP_HMAC_SECRET');
  });

  it('rejects out-of-range session and step-up TTL settings', () => {
    expect(() => validateEnvironment(devConfig({ SESSION_IDLE_TTL_MINUTES: '0' })))
      .toThrow('Environment validation failed');
    expect(() => validateEnvironment(devConfig({ SESSION_ABSOLUTE_TTL_HOURS: '0' })))
      .toThrow('Environment validation failed');
    expect(() => validateEnvironment(devConfig({ STEP_UP_TTL_MINUTES: '999' })))
      .toThrow('Environment validation failed');
    expect(() => validateEnvironment(devConfig({ SESSION_MAX_CONCURRENT: '0' })))
      .toThrow('Environment validation failed');
  });
});
