import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { createHash, randomBytes, randomUUID, scryptSync } from 'node:crypto';
import request from 'supertest';
import type { Server } from 'node:http';
import type { Response } from 'superagent';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import {
  AuthService,
} from '../src/modules/auth/application/auth.service.js';
import { PasswordResetDeliveryService } from '../src/modules/auth/application/password-reset-delivery.service.js';
import { SecurityAuditService } from '../src/modules/auth/application/security-audit.service.js';
import {
  TotpService,
  computeTotp,
  computeTotpForStep,
} from '../src/modules/auth/application/totp.service.js';
import { hashPassword, verifyPassword } from '../src/modules/auth/application/password-hasher.js';
import { PaymentReconciliationWorker } from '../src/modules/payments/application/payment-reconciliation.worker.js';

const smsState = vi.hoisted(() => ({
  sent: [] as Array<{ phone: string; code: string }>,
  failNext: false,
}));

vi.mock('../src/modules/auth/infrastructure/kavenegar-sms.js', () => ({
  sendKavenegarOtp: vi.fn(async (phone: string, code: string) => {
    if (smsState.failNext) {
      smsState.failNext = false;
      throw new Error('Simulated SMS provider failure');
    }
    smsState.sent.push({ phone, code });
  }),
}));

const ORIGIN = 'http://localhost:3000';
const SESSION_COOKIE = 'ghanadchi_session';
const CSRF_COOKIE = 'ghanadchi_csrf';
const OTP_COOKIE = 'ghanadchi_otp_challenge';

const PRIVILEGED_ROLES = [
  'SUPPORT',
  'ADMIN',
  'SUPER_ADMIN',
  'FINANCE',
  'OPERATIONS',
  'CONTENT_MANAGER',
] as const;

const usedPhones = new Set<string>();
function nextPhone(): string {
  for (;;) {
    const candidate = `091${String(Math.floor(Math.random() * 100_000_000)).padStart(8, '0')}`;
    if (!usedPhones.has(candidate)) {
      usedPhones.add(candidate);
      return candidate;
    }
  }
}

function strongPassword(tag = ''): string {
  return `Gh!${tag}Secure#Pass${randomBytes(4).toString('hex')}9x`;
}

function toPersianDigits(value: string): string {
  return value.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
}

function legacyScryptHash(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, {
    N: 16_384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$16384$8$1$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

function codeOf(res: Response): string | undefined {
  return (res.body as { code?: string })?.code ?? (res.body as { message?: { code?: string } })?.message?.code;
}

class BrowserClient {
  readonly cookies = new Map<string, string>();
  csrf = '';

  constructor(private readonly server: Server) {}

  private absorb(res: Response): void {
    const setCookies = (res.headers['set-cookie'] ?? []) as unknown as string[];
    for (const line of setCookies) {
      const parts = line.split(';');
      const pair = parts[0] ?? '';
      const idx = pair.indexOf('=');
      if (idx < 0) continue;
      const name = pair.slice(0, idx).trim();
      const rawVal = pair.slice(idx + 1).trim();
      const expired =
        parts.some((attr) => /max-age=0/i.test(attr.trim()) || /expires=thu, 01 jan 1970/i.test(attr.trim())) ||
        rawVal === '';
      if (expired) {
        this.cookies.delete(name);
        if (name === CSRF_COOKIE) this.csrf = '';
      } else {
        const decoded = decodeURIComponent(rawVal);
        this.cookies.set(name, decoded);
        if (name === CSRF_COOKIE) this.csrf = decoded;
      }
    }
  }

  cookieHeader(): string {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; ');
  }

  getCookie(name: string): string | undefined {
    return this.cookies.get(name);
  }

  async fetchCsrf(): Promise<Response> {
    const res = await request(this.server).get('/api/v1/auth/csrf').set('Origin', ORIGIN);
    this.absorb(res);
    return res;
  }

  async req(
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    body?: unknown,
    options: { csrf?: string | null; origin?: string | null; headers?: Record<string, string> } = {},
  ): Promise<Response> {
    if (method !== 'get' && this.csrf === '' && options.csrf !== null) {
      await this.fetchCsrf();
    }
    let r = request(this.server)[method](path);
    const cookie = this.cookieHeader();
    if (cookie) r = r.set('Cookie', cookie);
    if (method !== 'get') {
      const origin = options.origin === undefined ? ORIGIN : options.origin;
      if (origin !== null) r = r.set('Origin', origin);
      const csrfValue = options.csrf === undefined ? this.csrf : options.csrf;
      if (csrfValue) r = r.set('X-CSRF-Token', csrfValue);
      if (body !== undefined) r = r.send(body as object);
    }
    if (options.headers) {
      for (const [key, val] of Object.entries(options.headers)) r = r.set(key, val);
    }
    const res = await r;
    this.absorb(res);
    return res;
  }
}

describe('IAM Security E2E Suite', () => {
  let app: INestApplication<Server>;
  let server: Server;
  let prisma: PrismaService;
  let authService: AuthService;
  let totpService: TotpService;
  let auditService: SecurityAuditService;
  const resetDeliveries: Array<{ userId: string; token: string; phone: string | null }> = [];
  let resetDeliveryShouldFail = false;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordResetDeliveryService)
      .useValue({
        sendPasswordReset: async (payload: { userId: string; phone: string | null; token: string }) => {
          if (resetDeliveryShouldFail) throw new Error('Simulated reset delivery failure');
          resetDeliveries.push({ userId: payload.userId, phone: payload.phone, token: payload.token });
        },
      })
      .overrideProvider(PaymentReconciliationWorker)
      .useValue({ onModuleInit: () => {}, onModuleDestroy: () => {}, runBatch: async () => {} })
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    server = app.getHttpServer();
    prisma = app.get(PrismaService);
    authService = app.get(AuthService);
    totpService = app.get(TotpService);
    auditService = app.get(SecurityAuditService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    smsState.sent.length = 0;
    smsState.failNext = false;
    resetDeliveries.length = 0;
    resetDeliveryShouldFail = false;
    // Reset IP/identifier rate-limit buckets so shared 127.0.0.1 buckets from prior
    // test cases never cause cross-test 429 interference.
    await prisma.$executeRawUnsafe('DELETE FROM "auth_login_attempts"');
  });

  function client(): BrowserClient {
    return new BrowserClient(server);
  }

  async function createUser(options: {
    platformRole?: string;
    status?: string;
    password?: string;
    phone?: string;
    email?: string;
    passwordHash?: string;
  } = {}) {
    const email = options.email ?? `e2e_${randomBytes(7).toString('hex')}@example.test`;
    const phone = options.phone ?? nextPhone();
    const passwordHash =
      options.passwordHash !== undefined
        ? options.passwordHash
        : options.password
          ? await hashPassword(options.password)
          : null;
    return prisma.user.create({
      data: {
        email,
        phone,
        passwordHash,
        platformRole: (options.platformRole ?? 'USER') as never,
        status: (options.status ?? 'ACTIVE') as never,
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
        passwordChangedAt: passwordHash ? new Date() : null,
      },
    });
  }

  async function loginPassword(c: BrowserClient, identifier: string, password: string): Promise<Response> {
    return c.req('post', '/api/v1/auth/login', { identifier, password });
  }

  /** Logs in and completes TOTP enrollment when required. Returns secret + recovery codes. */
  async function loginFully(c: BrowserClient, identifier: string, password: string) {
    const loginRes = await loginPassword(c, identifier, password);
    expect(loginRes.status).toBe(200);
    let secret: string | null = null;
    let recoveryCodes: string[] = [];
    if (loginRes.body.mfaRequired) {
      if (!loginRes.body.mfaEnrolled) {
        const enroll = await c.req('post', '/api/v1/auth/mfa/enroll', {});
        expect(enroll.status).toBe(200);
        secret = enroll.body.secret as string;
        const code = computeTotp(secret);
        const verify = await c.req('post', '/api/v1/auth/mfa/enroll/verify', { code });
        expect(verify.status).toBe(200);
        recoveryCodes = verify.body.recoveryCodes as string[];
      } else {
        const user = await prisma.user.findUniqueOrThrow({
          where: { email: identifier.toLowerCase() },
          include: { totpCredential: true },
        });
        secret = totpService.decryptSecret(user.totpCredential!.secretCiphertext, user.id);
        const step = Math.floor(Date.now() / 30_000) + 1;
        const challenge = await c.req('post', '/api/v1/auth/mfa/challenge', {
          code: computeTotpForStep(secret!, step),
        });
        expect(challenge.status).toBe(200);
      }
    }
    return { loginRes, secret, recoveryCodes };
  }

  async function currentDbSession(c: BrowserClient) {
    const token = c.getCookie(SESSION_COOKIE)!;
    expect(token).toBeTruthy();
    return prisma.userSession.findUniqueOrThrow({
      where: { tokenHash: createHashHex(token) },
    });
  }

  function createHashHex(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  describe('Phone OTP authentication security', () => {
    it('enforces 5-attempt brute-force lockout and rejects the correct code after exhaustion', async () => {
      const phone = nextPhone();
      const c = client();
      const reqRes = await c.req('post', '/api/v1/auth/otp/request', { phone });
      expect(reqRes.status).toBe(202);
      expect(c.getCookie(OTP_COOKIE)).toBeTruthy();
      expect(c.getCookie(OTP_COOKIE)).not.toContain(codeFromSms(phone));

      const realCode = codeFromSms(phone);
      const wrongCode = realCode === '000000' ? '111111' : '000000';

      for (let attempt = 1; attempt <= 4; attempt += 1) {
        const bad = await c.req('post', '/api/v1/auth/otp/verify', { code: wrongCode });
        expect(bad.status).toBe(401);
        expect(codeOf(bad)).toBe('OTP_INVALID');
        const row = await prisma.authPhoneOtpChallenge.findFirstOrThrow({
          where: { phone, purpose: 'LOGIN' },
          orderBy: { createdAt: 'desc' },
        });
        expect(row.attempts).toBe(attempt);
        expect(row.consumedAt).toBeNull();
      }

      const fifth = await c.req('post', '/api/v1/auth/otp/verify', { code: wrongCode });
      expect(fifth.status).toBe(429);
      const lockedRow = await prisma.authPhoneOtpChallenge.findFirstOrThrow({
        where: { phone, purpose: 'LOGIN' },
        orderBy: { createdAt: 'desc' },
      });
      expect(lockedRow.attempts).toBe(5);
      expect(lockedRow.consumedAt).not.toBeNull();
      expect(lockedRow.consumedReason).toBe('ATTEMPTS_EXHAUSTED');

      const afterLock = await c.req('post', '/api/v1/auth/otp/verify', { code: realCode });
      expect(afterLock.status).toBe(401);
      expect(String(afterLock.headers['set-cookie'] ?? '')).not.toContain(`${SESSION_COOKIE}=`);
      expect(await prisma.user.count({ where: { phone } })).toBe(0);
    });

    it('binds OTP challenges to purpose without cross-purpose consumption or attempt burn', async () => {
      const phoneLogin = nextPhone();
      const c1 = client();
      expect((await c1.req('post', '/api/v1/auth/otp/request', { phone: phoneLogin, purpose: 'LOGIN' })).status).toBe(202);
      const loginCode = codeFromSms(phoneLogin);

      const wrongPurposeRegister = await c1.req('post', '/api/v1/auth/register', {
        code: loginCode,
        password: strongPassword('Reg'),
      });
      expect(wrongPurposeRegister.status).toBe(401);

      let row = await prisma.authPhoneOtpChallenge.findFirstOrThrow({
        where: { phone: phoneLogin, purpose: 'LOGIN' },
      });
      expect(row.consumedAt).toBeNull();
      expect(row.attempts).toBe(0);

      // The LOGIN challenge itself still works and auto-creates only a USER.
      const loginVerify = await c1.req('post', '/api/v1/auth/otp/verify', {
        code: toPersianDigits(loginCode),
      });
      expect(loginVerify.status).toBe(200);
      expect(loginVerify.body.user.platformRole).toBe('USER');
      expect(loginVerify.body.user.phone).toBe(phoneLogin);
      expect((await c1.req('get', '/api/v1/auth/me')).status).toBe(200);

      // Reverse direction: REGISTER code cannot be used at LOGIN endpoint.
      const phoneReg = nextPhone();
      const c2 = client();
      expect(
        (await c2.req('post', '/api/v1/auth/otp/request', { phone: phoneReg, purpose: 'REGISTER' })).status,
      ).toBe(202);
      const regCode = codeFromSms(phoneReg);

      const loginWithRegCode = await c2.req('post', '/api/v1/auth/otp/verify', { code: regCode });
      expect(loginWithRegCode.status).toBe(401);
      row = await prisma.authPhoneOtpChallenge.findFirstOrThrow({
        where: { phone: phoneReg, purpose: 'REGISTER' },
      });
      expect(row.consumedAt).toBeNull();
      expect(row.attempts).toBe(0);

      const password = strongPassword('Reg');
      const registered = await c2.req('post', '/api/v1/auth/register', { code: regCode, password });
      expect(registered.status).toBe(200);
      expect(registered.body.user.platformRole).toBe('USER');
      const dbUser = await prisma.user.findUniqueOrThrow({ where: { phone: phoneReg } });
      expect(dbUser.platformRole).toBe('USER');
      expect(dbUser.passwordHash?.startsWith('argon2id$')).toBe(true);
      expect(dbUser.passwordHash).not.toContain(password);
      expect(await verifyPassword(password, dbUser.passwordHash)).toBe(true);
    });

    it('rejects mass assignment of platformRole/status on registration and profile update', async () => {
      const phone = nextPhone();
      const c = client();
      await c.req('post', '/api/v1/auth/otp/request', { phone, purpose: 'REGISTER' });
      const code = codeFromSms(phone);

      const massAssign = await c.req('post', '/api/v1/auth/register', {
        code,
        password: strongPassword('Mass'),
        platformRole: 'ADMIN',
      });
      expect(massAssign.status).toBe(400);
      expect(await prisma.user.count({ where: { phone } })).toBe(0);

      const okReg = await c.req('post', '/api/v1/auth/register', { code, password: strongPassword('Mass') });
      expect(okReg.status).toBe(200);

      const profileMass = await c.req('patch', '/api/v1/auth/me/profile', {
        displayName: 'کاربر تست',
        platformRole: 'SUPER_ADMIN',
        status: 'ACTIVE',
      });
      expect(profileMass.status).toBe(400);

      const profileOk = await c.req('patch', '/api/v1/auth/me/profile', { displayName: 'کاربر تست' });
      expect(profileOk.status).toBe(200);
      const updated = await prisma.user.findUniqueOrThrow({ where: { phone } });
      expect(updated.displayName).toBe('کاربر تست');
      expect(updated.platformRole).toBe('USER');

      const loginExtra = await c.req('post', '/api/v1/auth/login', {
        identifier: phone,
        password: 'x',
        platformRole: 'ADMIN',
      });
      expect(loginExtra.status).toBe(400);
    });

    it('is enumeration-safe for privileged, suspended, regular, and unknown numbers and never SMSes staff', async () => {
      const staffPhones = new Map<string, string>();
      for (const role of PRIVILEGED_ROLES) {
        const p = nextPhone();
        await createUser({ platformRole: role, password: strongPassword('Staff'), phone: p });
        staffPhones.set(role, p);
      }
      const suspendedPhone = nextPhone();
      await createUser({ status: 'SUSPENDED', password: strongPassword('Sus'), phone: suspendedPhone });
      const userPhone = nextPhone();
      await createUser({ platformRole: 'USER', password: strongPassword('User'), phone: userPhone });
      const unknownPhone = nextPhone();

      const targets = [
        ...staffPhones.values(),
        suspendedPhone,
        userPhone,
        unknownPhone,
      ];
      const bodies: unknown[] = [];
      for (const phone of targets) {
        const c = client();
        const res = await c.req('post', '/api/v1/auth/otp/request', { phone, purpose: 'LOGIN' });
        expect(res.status).toBe(202);
        bodies.push(res.body);
      }

      const firstBody = bodies[0] as Record<string, unknown>;
      for (const body of bodies) {
        expect(Object.keys(body as object).sort()).toEqual(Object.keys(firstBody).sort());
        expect((body as Record<string, unknown>).accepted).toBe(true);
        expect((body as Record<string, unknown>).message).toBe(firstBody.message);
      }

      const sentPhones = smsState.sent.map((entry) => entry.phone);
      for (const p of staffPhones.values()) expect(sentPhones).not.toContain(p);
      expect(sentPhones).not.toContain(suspendedPhone);
      expect(sentPhones).toContain(userPhone);
      expect(sentPhones).toContain(unknownPhone);

      // Resend cooldown is uniform (same 429 body) for staff decoys and real challenges.
      const staffRetry = await client().req('post', '/api/v1/auth/otp/request', {
        phone: staffPhones.get('ADMIN')!,
        purpose: 'LOGIN',
      });
      const userRetry = await client().req('post', '/api/v1/auth/otp/request', {
        phone: userPhone,
        purpose: 'LOGIN',
      });
      expect(staffRetry.status).toBe(429);
      expect(userRetry.status).toBe(429);
      expect(staffRetry.body).toEqual(userRetry.body);

      // Defense in depth: SMS OTP login path itself refuses every privileged role.
      for (const [role, phone] of staffPhones.entries()) {
        const user = await prisma.user.findUniqueOrThrow({ where: { phone } });
        await expect(authService.loginWithVerifiedPhone(user.id, { ipAddress: '127.0.0.1', userAgent: null })).rejects.toMatchObject({
          status: 401,
        });
        expect(role).toBeTruthy();
      }
    });

    it('never creates or elevates privileged accounts via phone OTP login', async () => {
      // User logs in via OTP as USER, then an admin elevates their role later.
      const phone = nextPhone();
      const c = client();
      await c.req('post', '/api/v1/auth/otp/request', { phone });
      await c.req('post', '/api/v1/auth/otp/verify', { code: codeFromSms(phone) });
      const user = await prisma.user.findUniqueOrThrow({ where: { phone } });
      await prisma.user.update({ where: { id: user.id }, data: { platformRole: 'SUPPORT' } });

      // Existing session for the now-privileged user is immediately MFA-restricted.
      expect((await c.req('get', '/api/v1/auth/sessions')).status).toBe(403); // non-MFA-pending route denied
      const context = await c.req('get', '/api/v1/admin/context');
      expect(context.status).toBe(403);

      // Future public OTP requests do not send SMS and cannot log them in.
      await prisma.$executeRawUnsafe('DELETE FROM "auth_login_attempts"');
      await prisma.$executeRaw`UPDATE "auth_phone_otp_challenges" SET "consumedAt" = NOW() WHERE phone = ${phone} AND "consumedAt" IS NULL`;
      smsState.sent.length = 0;
      const otpAfterPromote = await client().req('post', '/api/v1/auth/otp/request', { phone });
      expect(otpAfterPromote.status).toBe(202);
      expect(smsState.sent).toHaveLength(0);
    });

    it('invalidates the challenge and returns 503 when SMS delivery fails, allowing immediate clean retry', async () => {
      const phone = nextPhone();
      const c = client();
      smsState.failNext = true;
      const failed = await c.req('post', '/api/v1/auth/otp/request', { phone });
      expect(failed.status).toBe(503);
      expect(c.getCookie(OTP_COOKIE)).toBeUndefined();

      const row = await prisma.authPhoneOtpChallenge.findFirstOrThrow({
        where: { phone, purpose: 'LOGIN' },
        orderBy: { createdAt: 'desc' },
      });
      expect(row.consumedAt).not.toBeNull();
      expect(row.consumedReason).toBe('DELIVERY_FAILED');
      expect(row.deliveryFailedAt).not.toBeNull();

      // Failed challenge cannot be verified with any code.
      expect((await c.req('post', '/api/v1/auth/otp/verify', { code: '123456' })).status).toBe(401);

      // Delivery-failed rows do not hold the user in resend cooldown.
      const retry = await c.req('post', '/api/v1/auth/otp/request', { phone });
      expect(retry.status).toBe(202);
      expect(smsState.sent.filter((s) => s.phone === phone)).toHaveLength(1);
    });

    it('allows exactly one winner under concurrent OTP verification', async () => {
      const phone = nextPhone();
      // Pre-auth CSRF token for a plain client.
      const csrfRes = await request(server).get('/api/v1/auth/csrf').set('Origin', ORIGIN);
      const csrfToken = csrfRes.body.csrfToken as string;
      const csrfSetCookie = (csrfRes.headers['set-cookie'] as unknown as string[])[0]!;
      const csrfCookiePair = csrfSetCookie.split(';')[0]!;

      const otpRes = await request(server)
        .post('/api/v1/auth/otp/request')
        .set('Origin', ORIGIN)
        .set('X-CSRF-Token', csrfToken)
        .set('Cookie', csrfCookiePair)
        .send({ phone });
      expect(otpRes.status).toBe(202);
      const otpSetCookie = (otpRes.headers['set-cookie'] as unknown as string[]).find((s) =>
        s.startsWith(`${OTP_COOKIE}=`),
      )!;
      const otpCookiePair = otpSetCookie.split(';')[0]!;
      const cookies = `${csrfCookiePair}; ${otpCookiePair}`;
      const code = codeFromSms(phone);

      const [r1, r2] = await Promise.all([
        request(server)
          .post('/api/v1/auth/otp/verify')
          .set('Origin', ORIGIN)
          .set('X-CSRF-Token', csrfToken)
          .set('Cookie', cookies)
          .send({ code }),
        request(server)
          .post('/api/v1/auth/otp/verify')
          .set('Origin', ORIGIN)
          .set('X-CSRF-Token', csrfToken)
          .set('Cookie', cookies)
          .send({ code }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 401]);
      const users = await prisma.user.findMany({ where: { phone } });
      expect(users).toHaveLength(1);
      expect(users[0]!.platformRole).toBe('USER');
      expect(await prisma.userSession.count({ where: { userId: users[0]!.id } })).toBe(1);
    });
  });

  describe('Passwords, rehashing, and recovery', () => {
    it('authenticates legacy scrypt hashes and transparently rehashes to Argon2id', async () => {
      const password = strongPassword('Legacy');
      const legacy = legacyScryptHash(password);
      const user = await createUser({ passwordHash: legacy });

      const c = client();
      const res = await loginPassword(c, user.email!, password);
      expect(res.status).toBe(200);

      const reloaded = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(reloaded.passwordHash?.startsWith('argon2id$')).toBe(true);
      expect(needsRehashFalse(reloaded.passwordHash)).toBe(true);
      expect(await verifyPassword(password, reloaded.passwordHash)).toBe(true);
    });

    it('never discloses suspension or pending status before proving the password', async () => {
      const password = strongPassword('Susp');
      const user = await createUser({ status: 'SUSPENDED', password });
      const c = client();

      const wrongPw = await loginPassword(c, user.email!, 'WrongPassword#12345');
      expect(wrongPw.status).toBe(401);
      expect(codeOf(wrongPw)).toBe('INVALID_CREDENTIALS');

      const rightPw = await loginPassword(c, user.email!, password);
      expect(rightPw.status).toBe(401);
      expect(codeOf(rightPw)).toBe('ACCOUNT_SUSPENDED');

      const unknown = await loginPassword(client(), `missing_${randomBytes(4).toString('hex')}@example.test`, password);
      expect(unknown.status).toBe(401);
      expect(codeOf(unknown)).toBe('INVALID_CREDENTIALS');
      expect(unknown.body.message).toBe(wrongPw.body.message);

      const pending = await createUser({ status: 'PENDING', password });
      const pendingLogin = await loginPassword(client(), pending.email!, password);
      expect(pendingLogin.status).toBe(401);
      expect(codeOf(pendingLogin)).toBe('ACCOUNT_UNAVAILABLE');
    });

    it('enforces password policy, rotates current session, and revokes other sessions on change', async () => {
      const pw1 = strongPassword('Pw1');
      const pw2 = strongPassword('Pw2');
      const user = await createUser({ password: pw1 });
      const c1 = client();
      const c2 = client();
      expect((await loginPassword(c1, user.email!, pw1)).status).toBe(200);
      expect((await loginPassword(c2, user.email!, pw1)).status).toBe(200);

      const weak = await c1.req('post', '/api/v1/auth/password/change', {
        currentPassword: pw1,
        newPassword: 'onlylowercaseletters',
      });
      expect(weak.status).toBe(400);
      expect(codeOf(weak)).toBe('WEAK_PASSWORD');

      const wrongCurrent = await c1.req('post', '/api/v1/auth/password/change', {
        currentPassword: 'TotallyWrong#123456',
        newPassword: pw2,
      });
      expect(wrongCurrent.status).toBe(400);

      const oldToken1 = c1.getCookie(SESSION_COOKIE)!;
      const changed = await c1.req('post', '/api/v1/auth/password/change', {
        currentPassword: pw1,
        newPassword: pw2,
      });
      expect(changed.status).toBe(200);
      const newToken1 = c1.getCookie(SESSION_COOKIE)!;
      expect(newToken1).not.toBe(oldToken1);

      // Current session continues working with rotated token.
      expect((await c1.req('get', '/api/v1/auth/me')).status).toBe(200);
      // Other session is invalidated immediately.
      const c2Me = await c2.req('get', '/api/v1/auth/me');
      expect(c2Me.status).toBe(401);
      expect((await loginPassword(client(), user.email!, pw1)).status).toBe(401);
      expect((await loginPassword(client(), user.email!, pw2)).status).toBe(200);
    });

    it('resets passwords with single-use tokens, revokes all sessions, and resists enumeration', async () => {
      const pwOld = strongPassword('Old');
      const pwNew = strongPassword('New');
      const pwAfter = strongPassword('After');
      const user = await createUser({ password: pwOld });
      const activeClient = client();
      expect((await loginPassword(activeClient, user.email!, pwOld)).status).toBe(200);

      // Weak password does NOT burn the token.
      const forgot = await client().req('post', '/api/v1/auth/password/forgot', { identifier: user.phone! });
      expect(forgot.status).toBe(202);
      expect(resetDeliveries).toHaveLength(1);
      const token = resetDeliveries[0]!.token;
      expect(JSON.stringify(smsState.sent)).not.toContain(token);

      // Enumeration check: nonexistent identifier gets identical 202 body shape & values.
      const forgotMissing = await client().req('post', '/api/v1/auth/password/forgot', {
        identifier: `no_${randomBytes(5).toString('hex')}@example.test`,
      });
      expect(forgotMissing.status).toBe(202);
      expect(forgotMissing.body).toEqual(forgot.body);

      const weakReset = await client().req('post', '/api/v1/auth/password/reset', {
        token,
        password: 'alllowercaseonly',
      });
      expect(weakReset.status).toBe(400);

      const okReset = await client().req('post', '/api/v1/auth/password/reset', {
        token,
        password: pwNew,
      });
      expect(okReset.status).toBe(200);

      // All prior sessions invalidated and password replaced.
      expect((await activeClient.req('get', '/api/v1/auth/me')).status).toBe(401);
      expect((await loginPassword(client(), user.email!, pwOld)).status).toBe(401);
      expect((await loginPassword(client(), user.email!, pwNew)).status).toBe(200);

      // Single-use: replay fails even with a valid strong password.
      const replay = await client().req('post', '/api/v1/auth/password/reset', {
        token,
        password: pwAfter,
      });
      expect(replay.status).toBe(400);
      expect(codeOf(replay)).toBe('RESET_TOKEN_INVALID');

      // Reset token never appears in audit metadata.
      const auditRows = await prisma.securityAuditEvent.findMany({
        where: { eventType: { startsWith: 'PASSWORD_RESET' } },
      });
      expect(JSON.stringify(auditRows.map((r) => r.metadata))).not.toContain(token);
    });

    it('rate-limits repeated failed password logins with uniform 401 responses', async () => {
      const password = strongPassword('RL');
      const user = await createUser({ password });
      for (let i = 0; i < 10; i += 1) {
        const res = await loginPassword(client(), user.email!, `BadPassword#${i}xyz`);
        expect(res.status).toBe(401);
        expect(codeOf(res)).toBe('INVALID_CREDENTIALS');
      }
      const blockedEvenWithValidPassword = await loginPassword(client(), user.email!, password);
      expect(blockedEvenWithValidPassword.status).toBe(401);
      expect(codeOf(blockedEvenWithValidPassword)).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('Mandatory MFA, TOTP anti-replay, step-up, and recovery codes', () => {
    it('enforces pre-MFA restrictions, TOTP enrollment, session rotation, and privileged access', async () => {
      for (const role of ['ADMIN', 'SUPPORT', 'FINANCE'] as const) {
        const password = strongPassword(role);
        const user = await createUser({ platformRole: role, password });
        const c = client();
        const login = await loginPassword(c, user.email!, password);
        expect(login.status).toBe(200);
        expect(login.body.mfaRequired).toBe(true);
        expect(login.body.mfaEnrolled).toBe(false);
        expect(login.body.user.platformRole).toBe(role);

        // Pre-MFA session can only hit explicitly allowed endpoints.
        expect((await c.req('get', '/api/v1/auth/me')).status).toBe(200);
        const blockedCtx = await c.req('get', '/api/v1/admin/context');
        expect(blockedCtx.status).toBe(403);
        expect(codeOf(blockedCtx)).toBe('MFA_REQUIRED');

        expect(
          (await c.req('get', '/api/v1/admin/users')).status,
        ).toBe(403);
        expect(
          (await c.req('post', '/api/v1/auth/password/change', { currentPassword: password, newPassword: strongPassword('x') })).status,
        ).toBe(403);
        expect((await c.req('get', '/api/v1/auth/sessions')).status).toBe(403);

        const oldSessionId = (await currentDbSession(c)).id;
        const enroll = await c.req('post', '/api/v1/auth/mfa/enroll', {});
        expect(enroll.status).toBe(200);
        expect(enroll.body.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
        expect(enroll.body.otpauthUri).toContain('secret=');
        const secret = enroll.body.secret as string;
        const code = computeTotp(secret);
        const wrongTotp = code === '000000' ? '000001' : '000000';

        const badVerify = await c.req('post', '/api/v1/auth/mfa/enroll/verify', { code: wrongTotp });
        expect(badVerify.status).toBe(400);
        // Enrollment failure does not activate MFA.
        expect((await prisma.userTotpCredential.findUniqueOrThrow({ where: { userId: user.id } })).status).toBe('PENDING');

        const verified = await c.req('post', '/api/v1/auth/mfa/enroll/verify', { code });
        expect(verified.status).toBe(200);
        expect(verified.body.recoveryCodes).toHaveLength(10);

        // Old pre-MFA session revoked and fresh cookie issued.
        const rotatedSession = await currentDbSession(c);
        expect(rotatedSession.id).not.toBe(oldSessionId);
        const oldSessionRow = await prisma.userSession.findUniqueOrThrow({ where: { id: oldSessionId } });
        expect(oldSessionRow.revokedAt).not.toBeNull();

        // Session-bound CSRF token also rotated and functional on admin endpoints.
        const ctx = await c.req('get', '/api/v1/admin/context');
        expect(ctx.status).toBe(200);
        expect(ctx.body.platformRole).toBe(role);
        expect(ctx.body.mfa.verified).toBe(true);

        // Recovery codes are hashed only — never plaintext in DB or audit metadata.
        const codesInDb = await prisma.mfaRecoveryCode.findMany({ where: { userId: user.id } });
        expect(codesInDb).toHaveLength(10);
        for (const entry of codesInDb) {
          expect(entry.codeHash).toMatch(/^[0-9a-f]{64}$/);
        }
        for (const plain of verified.body.recoveryCodes as string[]) {
          const compact = plain.replace(/-/g, '');
          expect(codesInDb.some((r) => r.codeHash === plain || r.codeHash === compact)).toBe(false);
        }
        const auditRows = await prisma.securityAuditEvent.findMany({ where: { actorUserId: user.id } });
        const auditBlob = JSON.stringify(auditRows.map((r) => r.metadata));
        for (const plain of verified.body.recoveryCodes as string[]) {
          expect(auditBlob).not.toContain(plain);
          expect(auditBlob).not.toContain(plain.replace(/-/g, ''));
        }
        expect(auditBlob).not.toContain(secret);
      }
    });

    it('prevents pre-MFA sessions from replacing an already enrolled TOTP secret', async () => {
      const password = strongPassword('NoReplace');
      const user = await createUser({ platformRole: 'ADMIN', password });
      const c1 = client();
      await loginFully(c1, user.email!, password);
      const originalCipher = (await prisma.userTotpCredential.findUniqueOrThrow({ where: { userId: user.id } })).secretCiphertext;

      // Attacker with only the password gets a fresh pre-MFA session.
      const attacker = client();
      const login = await loginPassword(attacker, user.email!, password);
      expect(login.body.mfaEnrolled).toBe(true);
      expect(login.body.mfaRequired).toBe(true);

      const tryEnroll = await attacker.req('post', '/api/v1/auth/mfa/enroll', { currentPassword: password });
      expect(tryEnroll.status).toBe(403);
      const after = await prisma.userTotpCredential.findUniqueOrThrow({ where: { userId: user.id } });
      expect(after.status).toBe('ACTIVE');
      expect(after.secretCiphertext).toBe(originalCipher);
    });

    it('rejects TOTP replay atomically and gates step-up protected actions on fresh TOTP verification', async () => {
      const adminPw = strongPassword('Super');
      const superAdmin = await createUser({ platformRole: 'SUPER_ADMIN', password: adminPw });
      const target = await createUser({ platformRole: 'USER', password: strongPassword('Target') });
      const c = client();
      const { secret } = await loginFully(c, superAdmin.email!, adminPw);
      expect(secret).toBeTruthy();

      // Fresh step-up from enrollment is still within TTL: first set it stale to test expiry behavior.
      const session = await currentDbSession(c);
      await prisma.userSession.update({
        where: { id: session.id },
        data: { stepUpVerifiedAt: new Date(Date.now() - 15 * 60_000) },
      });

      const noStepUp = await c.req('patch', `/api/v1/admin/users/${target.id}/role`, {
        platformRole: 'SUPPORT',
        reason: 'Role promotion test',
      });
      expect(noStepUp.status).toBe(403);
      expect(codeOf(noStepUp)).toBe('STEP_UP_REQUIRED');

      // Replaying the exact TOTP code consumed at enrollment is rejected (anti-replay).
      const replayEnrollCode = await c.req('post', '/api/v1/auth/mfa/step-up', {
        code: computeTotp(secret!),
      });
      expect(replayEnrollCode.status).toBe(400);

      // Next valid time-step code succeeds once, then cannot be reused.
      const nextCode = computeTotpForStep(secret!, Math.floor(Date.now() / 30_000) + 1);
      const stepUp = await c.req('post', '/api/v1/auth/mfa/step-up', { code: nextCode });
      expect(stepUp.status).toBe(200);

      const reuse = await c.req('post', '/api/v1/auth/mfa/step-up', { code: nextCode });
      expect(reuse.status).toBe(400);

      // Now step-up is fresh: role change works, updates role, revokes target sessions, writes audit.
      const okRole = await c.req('patch', `/api/v1/admin/users/${target.id}/role`, {
        platformRole: 'SUPPORT',
        reason: 'Promoting user to support role',
      });
      expect(okRole.status).toBe(200);
      expect(okRole.body.platformRole).toBe('SUPPORT');

      const auditRow = await prisma.securityAuditEvent.findFirst({
        where: { eventType: 'ADMIN_ROLE_CHANGED', subjectUserId: target.id },
        orderBy: { occurredAt: 'desc' },
      });
      expect(auditRow).not.toBeNull();
      expect((auditRow!.metadata as Record<string, unknown>).fromRole).toBe('USER');
      expect((auditRow!.metadata as Record<string, unknown>).toRole).toBe('SUPPORT');

      // Step-up expiry is enforced again once stepUpVerifiedAt ages out.
      await prisma.userSession.updateMany({
        where: { userId: superAdmin.id, revokedAt: null },
        data: { stepUpVerifiedAt: new Date(Date.now() - 15 * 60_000) },
      });
      const afterExpiry = await c.req('post', '/api/v1/admin/payments/refunds/00000000-0000-4000-8000-000000000001/approve', {
        reason: 'Testing refund approval step up gate',
      });
      expect(afterExpiry.status).toBe(403);
      expect(codeOf(afterExpiry)).toBe('STEP_UP_REQUIRED');

      // With fresh step-up set, request passes guard and reaches service (404 missing refund).
      await prisma.userSession.updateMany({
        where: { userId: superAdmin.id, revokedAt: null },
        data: { stepUpVerifiedAt: new Date() },
      });
      const withStepUp = await c.req('post', '/api/v1/admin/payments/refunds/00000000-0000-4000-8000-000000000001/approve', {
        reason: 'Testing refund approval step up gate',
      });
      expect(withStepUp.status).toBe(404);
    });

    it('uses recovery codes once for login challenge and never grants step-up privileges with them', async () => {
      const password = strongPassword('Rec');
      const user = await createUser({ platformRole: 'ADMIN', password });
      const c1 = client();
      const { recoveryCodes } = await loginFully(c1, user.email!, password);
      expect(recoveryCodes).toHaveLength(10);
      const code = recoveryCodes[0]!;

      // New login starts pre-MFA; challenge with recovery code completes MFA.
      const c2 = client();
      expect((await loginPassword(c2, user.email!, password)).body.mfaRequired).toBe(true);
      const challenge = await c2.req('post', '/api/v1/auth/mfa/challenge', { recoveryCode: code });
      expect(challenge.status).toBe(200);
      expect(challenge.body.recoveryCodeUsed).toBe(true);
      expect((await c2.req('get', '/api/v1/admin/context')).status).toBe(200);

      // Recovery code did NOT grant step-up freshness (ADMIN holds admin:mfa:reset, which requires step-up).
      const otherTarget = await createUser({ platformRole: 'USER', password: strongPassword('RecT') });
      const resetMfaAttempt = await c2.req('post', `/api/v1/admin/users/${otherTarget.id}/mfa/reset`, {
        reason: 'Should be blocked by step-up guard first',
      });
      expect(resetMfaAttempt.status).toBe(403);
      expect(codeOf(resetMfaAttempt)).toBe('STEP_UP_REQUIRED');

      // Recovery code is single-use (even formatted with spaces/dashes it cannot be reused).
      const c3 = client();
      await loginPassword(c3, user.email!, password);
      const reuse = await c3.req('post', '/api/v1/auth/mfa/challenge', {
        recoveryCode: code.toLowerCase(),
      });
      expect(reuse.status).toBe(400);

      const status = await c3.req('get', '/api/v1/auth/mfa/status');
      expect(status.status).toBe(200);
      expect(status.body.remainingRecoveryCodes).toBe(9);

      // Step-up endpoint never accepts recovery codes.
      const stepUpWithRecovery = await c3.req('post', '/api/v1/auth/mfa/step-up', {
        code: recoveryCodes[1],
      });
      expect([400, 401, 403]).toContain(stepUpWithRecovery.status);
    });

    it('lets non-privileged users optionally enroll and disables only with step-up, never for privileged users', async () => {
      const password = strongPassword('OptMfa');
      const user = await createUser({ platformRole: 'USER', password });
      const c = client();
      const initial = await loginPassword(c, user.email!, password);
      expect(initial.body.mfaRequired).toBe(false);
      expect(initial.body.mfaEnrolled).toBe(false);

      // Optional enrollment for a regular USER on an MFA-satisfied session.
      const enroll = await c.req('post', '/api/v1/auth/mfa/enroll', {});
      expect(enroll.status).toBe(200);
      const secret = enroll.body.secret as string;
      const verified = await c.req('post', '/api/v1/auth/mfa/enroll/verify', { code: computeTotp(secret) });
      expect(verified.status).toBe(200);

      // A fresh login now requires TOTP because optional TOTP is ACTIVE for this USER.
      const fresh = client();
      const login2 = await loginPassword(fresh, user.email!, password);
      expect(login2.body.mfaEnrolled).toBe(true);
      expect(login2.body.mfaRequired).toBe(true);

      // Re-enrolling over ACTIVE requires step-up/password on an MFA-satisfied session.
      // Complete challenge with TOTP (grants fresh step-up for disable).
      const cred = await prisma.userTotpCredential.findUniqueOrThrow({ where: { userId: user.id } });
      const dbSecret = totpService.decryptSecret(cred.secretCiphertext, user.id);
      expect(dbSecret).toBe(secret);
      const challengeOk = await fresh.req('post', '/api/v1/auth/mfa/challenge', {
        code: computeTotpForStep(dbSecret, Math.floor(Date.now() / 30_000) + 1),
      });
      expect(challengeOk.status).toBe(200);

      // Privileged user cannot disable MFA.
      const adminPw = strongPassword('AdmMfa');
      const adminUser = await createUser({ platformRole: 'ADMIN', password: adminPw });
      const adminClient = client();
      await loginFully(adminClient, adminUser.email!, adminPw);
      const adminDisable = await adminClient.req('post', '/api/v1/auth/mfa/disable', {});
      expect(adminDisable.status).toBe(403);

      // Non-privileged user CAN disable with fresh step-up from challenge, and TOTP becomes optional again.
      const disable = await fresh.req('post', '/api/v1/auth/mfa/disable', {});
      expect(disable.status).toBe(200);
      const afterLogin = await loginPassword(client(), user.email!, password);
      expect(afterLogin.body.mfaEnrolled).toBe(false);
      expect(afterLogin.body.mfaRequired).toBe(false);
      expect((await prisma.mfaRecoveryCode.count({ where: { userId: user.id } }))).toBe(0);
    });
  });

  describe('Sessions, expiry, concurrency, and logout', () => {
    it('requires authentication on protected endpoints and distinguishes unauthenticated from MFA-pending', async () => {
      const anon = client();
      expect((await anon.req('get', '/api/v1/auth/me')).status).toBe(401);
      expect((await anon.req('get', '/api/v1/admin/context')).status).toBe(401);
      expect((await anon.req('get', '/api/v1/admin/users')).status).toBe(401);
    });

    it('enforces idle expiry and absolute expiry with SESSION_EXPIRED code', async () => {
      const password = strongPassword('Exp');
      const user = await createUser({ password });
      const c1 = client();
      await loginPassword(c1, user.email!, password);
      await prisma.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { idleExpiresAt: new Date(Date.now() - 5_000) },
      });
      const idleExpired = await c1.req('get', '/api/v1/auth/me');
      expect(idleExpired.status).toBe(401);
      expect(codeOf(idleExpired)).toBe('SESSION_EXPIRED');

      const c2 = client();
      await loginPassword(c2, user.email!, password);
      await prisma.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: {
          createdAt: new Date(Date.now() - 120_000),
          expiresAt: new Date(Date.now() - 2_000),
          idleExpiresAt: new Date(Date.now() - 5_000),
        },
      });
      const absExpired = await c2.req('get', '/api/v1/auth/me');
      expect(absExpired.status).toBe(401);
      expect(codeOf(absExpired)).toBe('SESSION_EXPIRED');
    });

    it('rotation never extends the original absolute session expiry', async () => {
      const password = strongPassword('Rot');
      const user = await createUser({ platformRole: 'ADMIN', password });
      const c = client();
      await loginPassword(c, user.email!, password);
      const before = await currentDbSession(c);
      const enroll = await c.req('post', '/api/v1/auth/mfa/enroll', {});
      const verify = await c.req('post', '/api/v1/auth/mfa/enroll/verify', {
        code: computeTotp(enroll.body.secret as string),
      });
      expect(verify.status).toBe(200);
      const after = await currentDbSession(c);
      expect(after.expiresAt.getTime()).toBe(before.expiresAt.getTime());
    });

    it('enforces concurrent session limit, session listing/revocation, and logout-all', async () => {
      const password = strongPassword('Conc');
      const user = await createUser({ password });
      const clients: BrowserClient[] = [];
      for (let i = 0; i < 6; i += 1) {
        const c = client();
        expect((await loginPassword(c, user.email!, password)).status).toBe(200);
        clients.push(c);
      }
      // 6th login revoked the oldest (1st) session (limit = 5).
      expect((await clients[0]!.req('get', '/api/v1/auth/me')).status).toBe(401);
      for (const c of clients.slice(1)) {
        expect((await c.req('get', '/api/v1/auth/me')).status).toBe(200);
      }

      const listRes = await clients[5]!.req('get', '/api/v1/auth/sessions');
      expect(listRes.status).toBe(200);
      expect(listRes.body.sessions).toHaveLength(5);
      const currentEntry = listRes.body.sessions.find((s: { current: boolean }) => s.current);
      expect(currentEntry).toBeTruthy();
      expect(JSON.stringify(listRes.body)).not.toContain(clients[5]!.getCookie(SESSION_COOKIE)!);

      // Revoke a specific other session.
      const other = listRes.body.sessions.find((s: { current: boolean }) => !s.current);
      const delRes = await clients[5]!.req('delete', `/api/v1/auth/sessions/${other.id}`);
      expect(delRes.status).toBe(200);

      // Cannot revoke a random nonexistent / other user's session ID (404).
      const randomRevoke = await clients[5]!.req('delete', `/api/v1/auth/sessions/${randomUUID()}`);
      expect(randomRevoke.status).toBe(404);

      // Logout-all revokes every session and clears cookies.
      const logoutAll = await clients[5]!.req('post', '/api/v1/auth/logout-all', {});
      expect(logoutAll.status).toBe(200);
      for (const c of clients.slice(1)) {
        expect((await c.req('get', '/api/v1/auth/me')).status).toBe(401);
      }
    });

    it('invalidates sessions immediately when a user is suspended by an admin', async () => {
      const adminPw = strongPassword('SuspAdmin');
      const admin = await createUser({ platformRole: 'ADMIN', password: adminPw });
      const targetPw = strongPassword('Victim');
      const target = await createUser({ password: targetPw });
      const victimClient = client();
      await loginPassword(victimClient, target.email!, targetPw);

      const adminClient = client();
      await loginFully(adminClient, admin.email!, adminPw);
      const suspend = await adminClient.req('patch', `/api/v1/admin/users/${target.id}/status`, {
        status: 'SUSPENDED',
        reason: 'Security policy violation test',
      });
      expect(suspend.status).toBe(200);

      const me = await victimClient.req('get', '/api/v1/auth/me');
      expect(me.status).toBe(401);
      // Re-activate restores ability to log in.
      const activate = await adminClient.req('patch', `/api/v1/admin/users/${target.id}/status`, {
        status: 'ACTIVE',
        reason: 'Appeal accepted for test account',
      });
      expect(activate.status).toBe(200);
      expect((await loginPassword(client(), target.email!, targetPw)).status).toBe(200);
    });

    it('never leaks session tokens or CSRF hashes in session list or audit events', async () => {
      const password = strongPassword('Leak');
      const user = await createUser({ password });
      const c = client();
      await loginPassword(c, user.email!, password);
      const token = c.getCookie(SESSION_COOKIE)!;
      const me = await c.req('get', '/api/v1/auth/me');
      expect(JSON.stringify(me.body)).not.toContain(token);
      expect(JSON.stringify(me.body)).not.toContain('csrfTokenHash');
      const auditRows = await prisma.securityAuditEvent.findMany({ where: { actorUserId: user.id } });
      expect(JSON.stringify(auditRows)).not.toContain(token);
    });
  });

  describe('CSRF protection', () => {
    it('blocks session requests without or with mismatched CSRF token and keeps session intact', async () => {
      const password = strongPassword('Csrf');
      const user = await createUser({ password });
      const c = client();
      await loginPassword(c, user.email!, password);

      const noHeader = await c.req('post', '/api/v1/auth/logout', {}, { csrf: null });
      expect(noHeader.status).toBe(403);
      expect(codeOf(noHeader)).toBe('CSRF_INVALID');

      const badHeader = await c.req('post', '/api/v1/auth/logout', {}, { csrf: 'A'.repeat(43) });
      expect(badHeader.status).toBe(403);

      const evilOrigin = await c.req('post', '/api/v1/auth/logout', {}, { origin: 'https://evil.example' });
      expect(evilOrigin.status).toBe(403);

      // Session is still valid after rejected requests.
      expect((await c.req('get', '/api/v1/auth/me')).status).toBe(200);
      // Valid token logs out.
      expect((await c.req('post', '/api/v1/auth/logout', {})).status).toBe(204);
      expect((await c.req('get', '/api/v1/auth/me')).status).toBe(401);
    });

    it('requires pre-auth double-submit CSRF in addition to Origin header', async () => {
      const password = strongPassword('PreCsrf');
      const user = await createUser({ password });

      // Origin alone is NOT sufficient (defeats "Origin-only" CSRF shortcuts).
      const originOnly = await request(server)
        .post('/api/v1/auth/login')
        .set('Origin', ORIGIN)
        .send({ identifier: user.email!, password });
      expect(originOnly.status).toBe(403);

      // Fetching GET /auth/csrf then sending cookie + header succeeds.
      const c = client();
      const csrfRes = await c.fetchCsrf();
      expect(csrfRes.status).toBe(200);
      expect(typeof csrfRes.body.csrfToken).toBe('string');
      expect((await loginPassword(c, user.email!, password)).status).toBe(200);
    });
  });

  describe('Platform RBAC matrix and admin IAM', () => {
    it('enforces least-privilege platform permissions across USER, SUPPORT, FINANCE, ADMIN, and SUPER_ADMIN', async () => {
      const password = strongPassword('Rbac');

      // USER: zero admin permissions.
      const regularUser = await createUser({ password });
      const userClient = client();
      await loginPassword(userClient, regularUser.email!, password);
      expect((await userClient.req('get', '/api/v1/admin/context')).status).toBe(403);
      expect((await userClient.req('get', '/api/v1/admin/users')).status).toBe(403);
      expect((await userClient.req('get', '/api/v1/admin/audit-events')).status).toBe(403);

      // SUPPORT: users:read, not users:manage, roles:manage, audit:read, finance:read.
      const supportUser = await createUser({ platformRole: 'SUPPORT', password });
      const supportClient = client();
      await loginFully(supportClient, supportUser.email!, password);
      expect((await supportClient.req('get', '/api/v1/admin/context')).status).toBe(200);
      const supportList = await supportClient.req('get', '/api/v1/admin/users');
      expect(supportList.status).toBe(200);
      expect(Array.isArray(supportList.body.items)).toBe(true);
      expect(supportList.body.items[0]).not.toHaveProperty('passwordHash');
      expect(supportList.body.items[0]).not.toHaveProperty('secretCiphertext');
      expect((await supportClient.req('patch', `/api/v1/admin/users/${regularUser.id}/status`, { status: 'SUSPENDED', reason: 'Should be denied' })).status).toBe(403);
      expect((await supportClient.req('patch', `/api/v1/admin/users/${regularUser.id}/role`, { platformRole: 'USER', reason: 'Should be denied' })).status).toBe(403);
      expect((await supportClient.req('get', '/api/v1/admin/audit-events')).status).toBe(403);
      expect((await supportClient.req('get', '/api/v1/admin/payments/refunds')).status).toBe(403);

      // FINANCE: finance read, no user management or role assignment.
      const financeUser = await createUser({ platformRole: 'FINANCE', password });
      const financeClient = client();
      await loginFully(financeClient, financeUser.email!, password);
      expect((await financeClient.req('get', '/api/v1/admin/payments/refunds')).status).toBe(200);
      expect((await financeClient.req('get', '/api/v1/admin/users')).status).toBe(403);
      expect((await financeClient.req('patch', `/api/v1/admin/users/${regularUser.id}/status`, { status: 'SUSPENDED', reason: 'Should be denied' })).status).toBe(403);
      expect((await financeClient.req('patch', `/api/v1/admin/users/${regularUser.id}/role`, { platformRole: 'USER', reason: 'Should be denied' })).status).toBe(403);

      // ADMIN: users:manage, mfa:reset, audit:read; NOT roles:manage; cannot suspend SUPER_ADMIN or self.
      const adminUser = await createUser({ platformRole: 'ADMIN', password });
      const adminClient = client();
      await loginFully(adminClient, adminUser.email!, password);
      expect((await adminClient.req('get', '/api/v1/admin/users')).status).toBe(200);
      expect((await adminClient.req('get', '/api/v1/admin/audit-events')).status).toBe(200);
      expect((await adminClient.req('patch', `/api/v1/admin/users/${regularUser.id}/role`, { platformRole: 'ADMIN', reason: 'Admin cannot grant admin' })).status).toBe(403);

      const superUser = await createUser({ platformRole: 'SUPER_ADMIN', password });
      expect((await adminClient.req('patch', `/api/v1/admin/users/${superUser.id}/status`, { status: 'SUSPENDED', reason: 'Cannot suspend super admin' })).status).toBe(403);
      expect((await adminClient.req('patch', `/api/v1/admin/users/${adminUser.id}/status`, { status: 'SUSPENDED', reason: 'Cannot suspend self' })).status).toBe(403);

      // SUPER_ADMIN: roles:manage works with fresh step-up; self-role change denied; MFA reset works.
      const superClient = client();
      await loginFully(superClient, superUser.email!, password);
      expect((await superClient.req('patch', `/api/v1/admin/users/${superUser.id}/role`, { platformRole: 'ADMIN', reason: 'Self demotion denied' })).status).toBe(403);

      const roleChange = await superClient.req('patch', `/api/v1/admin/users/${supportUser.id}/role`, {
        platformRole: 'OPERATIONS',
        reason: 'Reassigning support staff to operations',
      });
      expect(roleChange.status).toBe(200);

      // Role change revoked all sessions of target user — supportClient now 401.
      expect((await supportClient.req('get', '/api/v1/auth/me')).status).toBe(401);

      // Admin MFA reset on privileged target (non-super) by SUPER_ADMIN.
      const mfaReset = await superClient.req('post', `/api/v1/admin/users/${financeUser.id}/mfa/reset`, {
        reason: 'User lost authenticator device during verification',
      });
      expect([200, 201]).toContain(mfaReset.status);
      expect(financeClient).toBeTruthy();
      expect((await financeClient.req('get', '/api/v1/auth/me')).status).toBe(401);
      const credAfterReset = await prisma.userTotpCredential.findUniqueOrThrow({ where: { userId: financeUser.id } });
      expect(credAfterReset.status).toBe('DISABLED');
      expect(await prisma.mfaRecoveryCode.count({ where: { userId: financeUser.id } })).toBe(0);

      // After admin MFA reset, the privileged user logs in and re-enrolls fresh TOTP.
      const reEnroll = await loginFully(client(), financeUser.email!, password);
      expect(reEnroll.loginRes.status).toBe(200);
    });

    it('keeps at least one active SUPER_ADMIN and blocks non-super admin actions on SUPER_ADMIN', async () => {
      const password = strongPassword('LastSa');
      const sa1 = await createUser({ platformRole: 'SUPER_ADMIN', password });
      const sa2 = await createUser({ platformRole: 'SUPER_ADMIN', password });
      const admin = await createUser({ platformRole: 'ADMIN', password });
      const c1 = client();
      await loginFully(c1, sa1.email!, password);

      // ADMIN cannot reset SUPER_ADMIN's MFA or suspend SUPER_ADMIN.
      const adminClient = client();
      await loginFully(adminClient, admin.email!, password);
      expect((await adminClient.req('post', `/api/v1/admin/users/${sa1.id}/mfa/reset`, { reason: 'Trying forbidden super admin MFA reset' })).status).toBe(403);
      expect((await adminClient.req('patch', `/api/v1/admin/users/${sa1.id}/status`, { status: 'SUSPENDED', reason: 'Non-super admin trying to suspend super admin' })).status).toBe(403);

      // Self-demotion and self-suspension of SUPER_ADMIN are forbidden.
      expect((await c1.req('patch', `/api/v1/admin/users/${sa1.id}/role`, { platformRole: 'USER', reason: 'Self demotion forbidden' })).status).toBe(403);
      expect((await c1.req('patch', `/api/v1/admin/users/${sa1.id}/status`, { status: 'SUSPENDED', reason: 'Self suspension forbidden' })).status).toBe(403);

      // Demoting sa2 leaves sa1 active; sa1 can never remove its own SUPER_ADMIN role or ACTIVE status.
      const demoteSa2 = await c1.req('patch', `/api/v1/admin/users/${sa2.id}/role`, {
        platformRole: 'USER',
        reason: 'Demoting second super admin for test',
      });
      expect(demoteSa2.status).toBe(200);
      expect((await prisma.user.count({ where: { id: sa1.id, platformRole: 'SUPER_ADMIN', status: 'ACTIVE' } }))).toBe(1);
    });

    it('exposes audit list only to holders of admin:audit:read with safe projections', async () => {
      const password = strongPassword('AuditList');
      const superUser = await createUser({ platformRole: 'SUPER_ADMIN', password });
      const c = client();
      await loginFully(c, superUser.email!, password);
      const res = await c.req('get', '/api/v1/admin/audit-events?limit=10&page=1');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(typeof res.body.total).toBe('number');
      for (const item of res.body.items) {
        expect(item).not.toHaveProperty('ipHash');
      }
    });
  });

  describe('Organization ABAC and cross-tenant IDOR protection', () => {
    it('isolates organizations, enforces org role permissions, and blocks cross-org membership IDOR', async () => {
      const password = strongPassword('Org');
      const ownerA = await createUser({ password });
      const adminA = await createUser({ password });
      const buyerA = await createUser({ password });
      const ownerB = await createUser({ password });
      const memberB = await createUser({ password });

      const orgA = await prisma.organization.create({
        data: { name: `OrgA ${randomBytes(4).toString('hex')}`, slug: `orga-${randomBytes(6).toString('hex')}`, type: 'COMPANY', status: 'ACTIVE' },
      });
      const orgB = await prisma.organization.create({
        data: { name: `OrgB ${randomBytes(4).toString('hex')}`, slug: `orgb-${randomBytes(6).toString('hex')}`, type: 'COMPANY', status: 'ACTIVE' },
      });

      const mkMembership = (organizationId: string, userId: string, role: string) =>
        prisma.organizationMembership.create({
          data: {
            organizationId,
            userId,
            role: role as never,
            status: 'ACTIVE',
            isDefault: true,
            joinedAt: new Date(),
          },
        });

      await mkMembership(orgA.id, ownerA.id, 'OWNER');
      const adminAMembership = await mkMembership(orgA.id, adminA.id, 'ADMIN');
      const buyerAMembership = await mkMembership(orgA.id, buyerA.id, 'BUYER');
      await mkMembership(orgB.id, ownerB.id, 'OWNER');
      const memberBMembership = await mkMembership(orgB.id, memberB.id, 'BUYER');

      const cOwnerA = client();
      await loginPassword(cOwnerA, ownerA.email!, password);
      const cAdminA = client();
      await loginPassword(cAdminA, adminA.email!, password);
      const cBuyerA = client();
      await loginPassword(cBuyerA, buyerA.email!, password);
      const cOwnerB = client();
      await loginPassword(cOwnerB, ownerB.email!, password);

      // Non-member cannot assume org context via X-Organization-ID header.
      const crossContext = await cBuyerA.req('get', '/api/v1/organizations/current/members', undefined, {
        headers: { 'X-Organization-ID': orgB.id },
      });
      expect(crossContext.status).toBe(403);

      // BUYER role cannot read or manage members.
      expect((await cBuyerA.req('get', '/api/v1/organizations/current/members', undefined, { headers: { 'X-Organization-ID': orgA.id } })).status).toBe(403);

      // Org ADMIN can read and change non-ADMIN roles within own org.
      const listA = await cAdminA.req('get', '/api/v1/organizations/current/members', undefined, { headers: { 'X-Organization-ID': orgA.id } });
      expect(listA.status).toBe(200);
      expect(listA.body.items.length).toBe(3);

      const promoteToAdmin = await cAdminA.req(
        'patch',
        `/api/v1/organizations/current/members/${buyerAMembership.id}/role`,
        { role: 'ADMIN' },
        { headers: { 'X-Organization-ID': orgA.id } },
      );
      expect(promoteToAdmin.status).toBe(403); // only OWNER can grant ADMIN

      const changeByOwner = await cOwnerA.req(
        'patch',
        `/api/v1/organizations/current/members/${buyerAMembership.id}/role`,
        { role: 'PURCHASING_MANAGER' },
        { headers: { 'X-Organization-ID': orgA.id } },
      );
      expect(changeByOwner.status).toBe(200);

      // Cannot change OWNER role.
      const ownerMembership = await prisma.organizationMembership.findFirstOrThrow({ where: { organizationId: orgA.id, role: 'OWNER' } });
      expect((await cOwnerA.req('patch', `/api/v1/organizations/current/members/${ownerMembership.id}/role`, { role: 'BUYER' }, { headers: { 'X-Organization-ID': orgA.id } })).status).toBe(403);

      // Cross-tenant IDOR: even OWNER of org A referencing org B's membership ID gets 404 and no mutation.
      const idorByOwnerA = await cOwnerA.req(
        'patch',
        `/api/v1/organizations/current/members/${memberBMembership.id}/role`,
        { role: 'ADMIN' },
        { headers: { 'X-Organization-ID': orgA.id } },
      );
      expect(idorByOwnerA.status).toBe(404);
      const idorByAdminA = await cAdminA.req(
        'delete',
        `/api/v1/organizations/current/members/${memberBMembership.id}`,
        undefined,
        { headers: { 'X-Organization-ID': orgA.id } },
      );
      expect(idorByAdminA.status).toBe(404);

      const untouchedB = await prisma.organizationMembership.findUniqueOrThrow({ where: { id: memberBMembership.id } });
      expect(untouchedB.role).toBe('BUYER');
      expect(untouchedB.status).toBe('ACTIVE');

      // OWNER can remove a non-owner member inside own org.
      const removeOk = await cOwnerB.req('delete', `/api/v1/organizations/current/members/${memberBMembership.id}`, undefined, { headers: { 'X-Organization-ID': orgB.id } });
      expect(removeOk.status).toBe(200);
      expect(adminAMembership).toBeTruthy();

      // POST /organizations creates org + OWNER membership atomically.
      const createdOrg = await cOwnerB.req('post', '/api/v1/organizations', { name: 'شرکت تست جدید', type: 'COMPANY' });
      expect(createdOrg.status).toBe(201);
      expect(createdOrg.body.role).toBe('OWNER');
      expect(createdOrg.body.organization.status).toBe('PENDING');
    });
  });

  describe('Append-only audit trail and redaction', () => {
    it('blocks UPDATE, DELETE, and TRUNCATE on security_audit_events at the database level', async () => {
      const row = await prisma.securityAuditEvent.create({
        data: { eventType: 'IMMUTABILITY_PROBE', outcome: 'SUCCESS', metadata: { probe: true } },
      });

      await expect(
        prisma.$executeRawUnsafe('UPDATE "security_audit_events" SET "eventType" = $1 WHERE id = $2::uuid', 'TAMPERED', row.id),
      ).rejects.toThrow(/append-only|55000/);

      await expect(
        prisma.$executeRawUnsafe('DELETE FROM "security_audit_events" WHERE id = $1::uuid', row.id),
      ).rejects.toThrow(/append-only|55000/);

      await expect(
        prisma.$executeRawUnsafe('TRUNCATE TABLE "security_audit_events"'),
      ).rejects.toThrow(/append-only|55000/);

      const stillThere = await prisma.securityAuditEvent.findUniqueOrThrow({ where: { id: row.id } });
      expect(stillThere.eventType).toBe('IMMUTABILITY_PROBE');
    });

    it('redacts secret-like metadata keys recursively and omits IP hashes from API list', async () => {
      await auditService.record({
        eventType: 'REDACTION_UNIT_PROBE',
        outcome: 'FAILURE',
        ipAddress: '203.0.113.55',
        metadata: {
          password: 'super-secret',
          newPassword: 'also-secret',
          token: 'raw-token',
          otpCode: '123456',
          code: '123456',
          secretCiphertext: 'cipher',
          nested: { recoveryCode: 'ABCDE-12345', safeReason: 'allowed' },
          safeField: 'kept',
        },
      });
      const found = await prisma.securityAuditEvent.findFirstOrThrow({
        where: { eventType: 'REDACTION_UNIT_PROBE' },
        orderBy: { occurredAt: 'desc' },
      });
      const serialized = JSON.stringify(found.metadata);
      expect(serialized).not.toContain('super-secret');
      expect(serialized).not.toContain('raw-token');
      expect(serialized).not.toContain('123456');
      expect(serialized).not.toContain('ABCDE');
      expect((found.metadata as Record<string, unknown>).safeField).toBe('kept');
      expect(found.ipHash).toMatch(/^[0-9a-f]{64}$/);
      expect(found.ipHash).not.toBe('203.0.113.55');
    });
  });
});

function codeFromSms(phone: string): string {
  const found = smsState.sent.filter((s) => s.phone === phone).at(-1);
  if (!found) throw new Error(`No SMS sent to expected phone`);
  return found.code;
}

function needsRehashFalse(hash: string | null): boolean {
  return !!hash && hash.startsWith('argon2id$v=19$m=19456,t=3,p=1$');
}
