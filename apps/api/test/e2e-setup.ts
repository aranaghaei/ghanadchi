import { randomBytes } from 'node:crypto';

// Force isolated test-only environment BEFORE Nest/Prisma modules read process.env.
// @nestjs/config gives process.env priority over .env files, so real local secrets
// in apps/api/.env are never used by these tests.
process.env.NODE_ENV = 'test';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://ghanadchi_iam_tester:iam_test_only_pw_12345@127.0.0.1:55439/ghanadchi_iam_test';
const parsed = new URL(testDatabaseUrl);
const dbName = parsed.pathname.replace(/^\//, '');
if (
  parsed.hostname !== '127.0.0.1' ||
  parsed.port !== '55439' ||
  !dbName.includes('test') ||
  ['ghanadchi_dev', 'ghanadchi_shadow', 'postgres'].includes(dbName)
) {
  throw new Error(`E2E safety guard: refusing non-isolated database target ${parsed.host}${parsed.pathname}`);
}

process.env.DATABASE_URL = testDatabaseUrl;
process.env.SHADOW_DATABASE_URL =
  'postgresql://ghanadchi_iam_tester:iam_test_only_pw_12345@127.0.0.1:55439/ghanadchi_iam_shadow';
process.env.CORS_ORIGINS = 'http://localhost:3000';
process.env.PUBLIC_WEB_URL = 'http://localhost:3000';
process.env.OTP_HMAC_SECRET = 'test_only_otp_hmac_secret_key_0123456789abcdefXYZ';
process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 0x42).toString('base64');
process.env.KAVENEGAR_API_KEY = 'test-kavenegar-api-key';
process.env.KAVENEGAR_OTP_TEMPLATE = 'login1';
process.env.SESSION_IDLE_TTL_MINUTES = '30';
process.env.SESSION_ABSOLUTE_TTL_HOURS = '12';
process.env.SESSION_MAX_CONCURRENT = '5';
process.env.STEP_UP_TTL_MINUTES = '5';
process.env.PASSWORD_RESET_TTL_MINUTES = '30';
process.env.PORT = '4100';

// Unique per worker/run marker to namespace rate-limit keys if needed.
process.env.E2E_RUN_ID = randomBytes(4).toString('hex');
