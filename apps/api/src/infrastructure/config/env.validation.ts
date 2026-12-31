import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Matches,
  Min,
  validateSync,
} from 'class-validator';

const MERCHANT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Accepts a 256-bit key encoded as 64-char hex, base64, or base64url and returns
 * the raw 32-byte key. Returns null for any malformed or wrong-size input.
 */
export function decodeAes256Key(value: unknown): Buffer | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  let decoded: Buffer | null = null;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    decoded = Buffer.from(trimmed, 'hex');
  } else if (/^[A-Za-z0-9+/]{43,44}={0,2}$/.test(trimmed)) {
    decoded = Buffer.from(trimmed, 'base64');
  } else if (/^[A-Za-z0-9_-]{43,44}$/.test(trimmed)) {
    decoded = Buffer.from(trimmed, 'base64url');
  }

  if (!decoded || decoded.length !== 32) return null;
  // Reject non-canonical base64 strings that decode to 32 bytes via ignored characters.
  const canonicalBase64 = decoded.toString('base64');
  if (
    !/^[0-9a-fA-F]{64}$/.test(trimmed) &&
    trimmed.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '') !==
      canonicalBase64.replace(/=+$/, '')
  ) {
    return null;
  }
  return decoded;
}

class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV?: string = 'development';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT?: number = 4000;

  @IsString()
  DATABASE_URL!: string;

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string = 'http://localhost:3000';

  @IsOptional()
  @IsString()
  PUBLIC_WEB_URL?: string = 'http://localhost:3000';

  @IsOptional()
  @IsString()
  @Matches(MERCHANT_UUID)
  ZARINPAL_MERCHANT_ID?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  ZARINPAL_SANDBOX?: string = 'false';

  @IsOptional()
  @IsIn(['true', 'false'])
  ZARINPAL_ALLOW_SANDBOX_IN_PRODUCTION?: string = 'false';

  @IsOptional()
  @IsString()
  ZARINPAL_BASE_URL?: string;

  @IsOptional()
  @IsString()
  ZARINPAL_CALLBACK_URL?: string;

  @IsOptional()
  @IsString()
  KAVENEGAR_API_KEY?: string;

  @IsOptional()
  @IsString()
  KAVENEGAR_OTP_TEMPLATE?: string = 'login1';

  @IsOptional()
  @IsString()
  KAVENEGAR_RESET_TEMPLATE?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{32,128}$/)
  OTP_HMAC_SECRET?: string;

  @IsOptional()
  @IsString()
  MFA_ENCRYPTION_KEY?: string;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(1440)
  SESSION_IDLE_TTL_MINUTES?: number = 30;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  SESSION_ABSOLUTE_TTL_HOURS?: number = 12;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  SESSION_MAX_CONCURRENT?: number = 5;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  STEP_UP_TTL_MINUTES?: number = 5;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(120)
  PASSWORD_RESET_TTL_MINUTES?: number = 30;

    @IsOptional()
    @IsString()
    S3_ENDPOINT?: string;

  @IsOptional()
  @IsString()
  S3_REGION?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9][a-z0-9.-]{1,62}$/)
  S3_BUCKET?: string;

  @IsOptional()
  @IsString()
  S3_ACCESS_KEY_ID?: string;

  @IsOptional()
  @IsString()
  S3_SECRET_ACCESS_KEY?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  S3_FORCE_PATH_STYLE?: string = 'true';
}

const INTEGER_ENV_KEYS = [
  'PORT',
  'SESSION_IDLE_TTL_MINUTES',
  'SESSION_ABSOLUTE_TTL_HOURS',
  'SESSION_MAX_CONCURRENT',
  'STEP_UP_TTL_MINUTES',
  'PASSWORD_RESET_TTL_MINUTES',
] as const;

function isValidHttpUrl(value: string, requireHttps: boolean): boolean {
  try {
    const url = new URL(value);
    return (
      (requireHttps ? url.protocol === 'https:' : ['http:', 'https:'].includes(url.protocol)) &&
      !url.username && !url.password && (url.href === value || url.href === `${value}/`)
    );
  } catch {
    return false;
  }
}

export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const normalizedConfig = { ...config };

  for (const key of INTEGER_ENV_KEYS) {
    if (typeof normalizedConfig[key] === 'string') {
      if (!/^[0-9]+$/.test(normalizedConfig[key] as string)) {
        throw new Error(`Environment validation failed: ${key} must be a valid integer string`);
      }
      normalizedConfig[key] = Number(normalizedConfig[key]);
    }
  }

  const validatedConfig = plainToInstance(EnvironmentVariables, normalizedConfig, {
    enableImplicitConversion: false,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    const details = errors.map((error) => Object.values(error.constraints ?? {}).join(', ')).join('; ');
    throw new Error(`Environment validation failed: ${details}`);
  }

  if (
    validatedConfig.NODE_ENV === 'production' &&
    validatedConfig.CORS_ORIGINS === 'http://localhost:3000'
  ) {
    throw new Error('Environment validation failed: production requires explicit CORS_ORIGINS');
  }

  const corsOrigins = validatedConfig.CORS_ORIGINS;
  if (typeof corsOrigins !== 'string' || corsOrigins.trim() === '') {
    throw new Error('Environment validation failed: CORS_ORIGINS must be a non-empty string');
  }
  const origins = corsOrigins.split(',').map((origin) => origin.trim());
  if (validatedConfig.NODE_ENV === 'production' && origins.some((origin) => !origin.startsWith('https://'))) {
    throw new Error('Environment validation failed: production CORS origins must use HTTPS');
  }
  if (origins.some((origin) => {
    try {
      const url = new URL(origin);
      return !['http:', 'https:'].includes(url.protocol) || url.origin !== origin || !!url.username || !!url.password;
    } catch {
      return true;
    }
  })) {
    throw new Error('Environment validation failed: CORS_ORIGINS must contain valid HTTP(S) origins');
  }

  const production = validatedConfig.NODE_ENV === 'production';

  const s3Keys = [
    'S3_ENDPOINT',
    'S3_REGION',
    'S3_BUCKET',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
  ] as const;

  const configuredS3Keys = s3Keys.filter(
    (key) =>
      typeof validatedConfig[key] === 'string' &&
      (validatedConfig[key] as string).trim() !== '',
  );

  if (configuredS3Keys.length !== 0 && configuredS3Keys.length !== s3Keys.length) {
    throw new Error(
      'Environment validation failed: all S3 settings must be configured together',
    );
  }

  if (configuredS3Keys.length === s3Keys.length) {
    const endpoint = validatedConfig.S3_ENDPOINT as string;

    if (!isValidHttpUrl(endpoint, production)) {
  throw new Error(
    'Environment validation failed: S3_ENDPOINT must be a valid absolute HTTP(S) URL',
  );
}

const endpointUrl = new URL(endpoint);

    if (
      endpointUrl.pathname !== '/' ||
      endpointUrl.search ||
      endpointUrl.hash
    ) {
      throw new Error(
        'Environment validation failed: S3_ENDPOINT must contain only protocol, host and port',
      );
    }

    if (endpoint.endsWith('/')) {
      throw new Error(
        'Environment validation failed: S3_ENDPOINT must not end with a slash',
      );
    }

    if (!(validatedConfig.S3_REGION as string).trim()) {
      throw new Error('Environment validation failed: S3_REGION cannot be empty');
    }

    if (!(validatedConfig.S3_ACCESS_KEY_ID as string).trim()) {
      throw new Error('Environment validation failed: S3_ACCESS_KEY_ID cannot be empty');
    }

    if (!(validatedConfig.S3_SECRET_ACCESS_KEY as string).trim()) {
      throw new Error('Environment validation failed: S3_SECRET_ACCESS_KEY cannot be empty');
    }
  }

  if (production && normalizedConfig.PUBLIC_WEB_URL === undefined) {
    throw new Error('Environment validation failed: production requires explicit PUBLIC_WEB_URL');
  }
  if (typeof validatedConfig.PUBLIC_WEB_URL === 'string' && !isValidHttpUrl(validatedConfig.PUBLIC_WEB_URL, production)) {
    throw new Error('Environment validation failed: PUBLIC_WEB_URL must be a valid HTTP(S) origin');
  }
  if (
    typeof validatedConfig.PUBLIC_WEB_URL === 'string' &&
    validatedConfig.PUBLIC_WEB_URL.includes(',')
  ) {
    throw new Error('Environment validation failed: PUBLIC_WEB_URL must be a single origin');
  }

  if (production && !validatedConfig.OTP_HMAC_SECRET) {
    throw new Error('Environment validation failed: production requires a strong OTP_HMAC_SECRET');
  }

  if (validatedConfig.MFA_ENCRYPTION_KEY !== undefined) {
    if (!decodeAes256Key(validatedConfig.MFA_ENCRYPTION_KEY)) {
      throw new Error('Environment validation failed: MFA_ENCRYPTION_KEY must be a 32-byte key encoded as hex, base64, or base64url');
    }
  }
  if (production && !validatedConfig.MFA_ENCRYPTION_KEY) {
    throw new Error('Environment validation failed: production requires MFA_ENCRYPTION_KEY');
  }
  if (production && validatedConfig.MFA_ENCRYPTION_KEY && validatedConfig.OTP_HMAC_SECRET) {
    const mfaKey = decodeAes256Key(validatedConfig.MFA_ENCRYPTION_KEY)!;
    const otpSecretBytes = Buffer.from(validatedConfig.OTP_HMAC_SECRET, 'utf8');
    if (mfaKey.length === otpSecretBytes.length && mfaKey.equals(otpSecretBytes)) {
      throw new Error('Environment validation failed: MFA_ENCRYPTION_KEY must differ from OTP_HMAC_SECRET');
    }
  }

  const merchantId = validatedConfig.ZARINPAL_MERCHANT_ID;
  const callbackUrl = validatedConfig.ZARINPAL_CALLBACK_URL;
  const baseUrl = validatedConfig.ZARINPAL_BASE_URL;
  const sandbox = validatedConfig.ZARINPAL_SANDBOX === 'true';

  if (production && (typeof merchantId !== 'string' || typeof callbackUrl !== 'string')) {
    throw new Error('Environment validation failed: production requires ZARINPAL_MERCHANT_ID and ZARINPAL_CALLBACK_URL');
  }
  if (merchantId && !MERCHANT_UUID.test(merchantId)) {
    throw new Error('Environment validation failed: ZARINPAL_MERCHANT_ID must be a merchant UUID');
  }
  if (merchantId && (typeof callbackUrl !== 'string' || !callbackUrl.trim())) {
    throw new Error('Environment validation failed: ZARINPAL_CALLBACK_URL is required when the merchant is configured');
  }
  if (typeof callbackUrl === 'string' && !isValidHttpUrl(callbackUrl, production)) {
    throw new Error('Environment validation failed: ZARINPAL_CALLBACK_URL must be a valid absolute URL');
  }
  if (typeof baseUrl === 'string' && !isValidHttpUrl(baseUrl, production)) {
    throw new Error('Environment validation failed: ZARINPAL_BASE_URL must be a valid absolute URL');
  }
  if (production && sandbox && validatedConfig.ZARINPAL_ALLOW_SANDBOX_IN_PRODUCTION !== 'true') {
    throw new Error('Environment validation failed: ZarinPal sandbox is blocked in production');
  }

  return validatedConfig as unknown as Record<string, unknown>;
}
