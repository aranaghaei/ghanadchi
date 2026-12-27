import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import type { Prisma } from '../../../infrastructure/database/generated/client.js';
import { sendKavenegarOtp } from '../infrastructure/kavenegar-sms.js';
import { normalizeIranPhone, toAsciiDigits } from './phone.js';
import { SecurityAuditService } from './security-audit.service.js';

export type PublicOtpPurpose = 'LOGIN' | 'REGISTER';

const OTP_TTL_MS = 5 * 60_000;
const RESEND_MS = 120_000;
const CHALLENGE_TTL_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;
const COOKIE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function secret(): string {
  const value = process.env.OTP_HMAC_SECRET;
  if (!value || value.length < 32) {
    throw new ServiceUnavailableException('OTP security configuration is unavailable.');
  }
  return value;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function hashCode(id: string, purpose: string, code: string): string {
  return createHmac('sha256', secret()).update(`${id}:${purpose}:${code}`).digest('hex');
}

function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  return createHmac('sha256', secret()).update(`otp-ip:${ip}`).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

interface ChallengeRow {
  id: string;
  userId: string | null;
  phone: string;
  purpose: string;
  otpHash: string;
  attempts: number;
  expiresAt: Date;
  otpExpiresAt: Date;
  consumedAt: Date | null;
}

type VerifyTxResult =
  | { ok: true; userId: string; phone: string; createdUser: boolean }
  | { ok: false; error: 'invalid' | 'expired' | 'locked' };

export interface OtpVerifyContext {
  phone: string;
  challengeUserId: string | null;
}

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: SecurityAuditService,
  ) {}

  private async consumeLimits(
    scope: string,
    identities: string[],
    limit: number,
    windowMs: number,
  ): Promise<boolean> {
    const keys = [...new Set(identities)].map((identity) =>
      createHash('sha256').update(`${scope}:${identity}`).digest('hex'),
    );
    const rows = await this.prisma.$queryRawUnsafe<Array<{ bucketKey: string; attempts: number }>>(
      `INSERT INTO "auth_login_attempts" ("bucketKey", "windowStartedAt", "attempts", "updatedAt")
       SELECT input.bucket_key, CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP
       FROM unnest($1::text[]) AS input(bucket_key)
       ON CONFLICT ("bucketKey") DO UPDATE SET
         "attempts" = CASE WHEN "auth_login_attempts"."windowStartedAt" <= CURRENT_TIMESTAMP - ($2 * INTERVAL '1 millisecond')
           THEN 1 ELSE "auth_login_attempts"."attempts" + 1 END,
         "windowStartedAt" = CASE WHEN "auth_login_attempts"."windowStartedAt" <= CURRENT_TIMESTAMP - ($2 * INTERVAL '1 millisecond')
           THEN CURRENT_TIMESTAMP ELSE "auth_login_attempts"."windowStartedAt" END,
         "updatedAt" = CURRENT_TIMESTAMP
       RETURNING "bucketKey", "attempts"`,
      keys,
      windowMs,
    );
    return keys.every((key) => {
      const row = rows.find((item) => item.bucketKey === key);
      return (row?.attempts ?? 0) <= limit;
    });
  }

  async request(
    phoneInput: string,
    ip: string | null,
    purpose: PublicOtpPurpose = 'LOGIN',
  ): Promise<{ token: string; expiresAt: Date; resendAfter: Date }> {
    const normalizedPurpose: PublicOtpPurpose =
      purpose === 'REGISTER' ? 'REGISTER' : 'LOGIN';
    const phone = normalizeIranPhone(phoneInput);

    // Phone and IP buckets apply identically to every number, regardless of account state.
    // Phone is limited to 5/hour per purpose; client IP is limited to 20/hour across OTP requests.
    const withinLimits = await this.consumeLimits(
      `auth:otp:request:${normalizedPurpose}:phone`,
      [phone],
      5,
      60 * 60_000,
    );
    const ipWithin = await this.consumeLimits(
      'auth:otp:request:ip',
      [ip ?? 'unknown'],
      20,
      60 * 60_000,
    );
    if (!withinLimits || !ipWithin) {
      throw new HttpException(
        'تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد تلاش کنید.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, status: true, deletedAt: true, platformRole: true },
    });

    // Strict public SMS OTP policy:
    // - LOGIN: brand-new phones (auto-register as USER) or ACTIVE platformRole === 'USER' only.
    // - REGISTER: brand-new phones only.
    // - Privileged roles (SUPPORT, ADMIN, SUPER_ADMIN, FINANCE, OPERATIONS, CONTENT_MANAGER)
    //   and suspended/deleted accounts never receive public OTP SMS.
    const canReceiveOtp =
      normalizedPurpose === 'LOGIN'
        ? !existingUser ||
          (existingUser.status === 'ACTIVE' &&
            existingUser.deletedAt === null &&
            existingUser.platformRole === 'USER')
        : !existingUser;

    // Fail uniformly when SMS is not configured at all (no per-account distinction).
    if (!process.env.KAVENEGAR_API_KEY?.trim()) {
      throw new ServiceUnavailableException('ارسال پیامک تأیید در دسترس نیست.');
    }

    const token = randomBytes(32).toString('base64url');
    const id = randomUUID();
    // For ineligible decoys, the OTP is a random value never delivered to anyone.
    const code = String(randomInt(100000, 1000000));
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);
    const otpExpiresAt = new Date(now.getTime() + OTP_TTL_MS);
    const resendAfter = new Date(now.getTime() + RESEND_MS);
    const otpHash = hashCode(id, normalizedPurpose, code);
    const tokenHash = hashToken(token);
    const ipHash = hashIp(ip);

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ locked: number }>>`
        WITH lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(hashtextextended(${phone}, 1))
        )
        SELECT COUNT(*)::int AS locked FROM lock
      `;

      const latest = await tx.$queryRaw<Array<{ resendAfter: Date }>>`
        SELECT "resendAfter" FROM "auth_phone_otp_challenges"
        WHERE phone = ${phone} AND "consumedAt" IS NULL
        ORDER BY "createdAt" DESC LIMIT 1
      `;
      // Resend cooldown is enforced identically for real and decoy challenges.
      if (latest[0] && latest[0].resendAfter.getTime() > now.getTime()) {
        throw new HttpException('برای دریافت کد جدید کمی صبر کنید.', HttpStatus.TOO_MANY_REQUESTS);
      }

      if (canReceiveOtp) {
        // Only supersede challenges of the same purpose so an attacker cannot
        // burn a user's LOGIN challenge by requesting a REGISTER decoy.
        await tx.$executeRaw`
          UPDATE "auth_phone_otp_challenges"
          SET "consumedAt" = ${now}, "consumedReason" = 'SUPERSEDED', "updatedAt" = ${now}
          WHERE phone = ${phone} AND purpose = ${normalizedPurpose} AND "consumedAt" IS NULL
        `;
      }

      await tx.$executeRaw`
        INSERT INTO "auth_phone_otp_challenges"
          (id, phone, purpose, "userId", "tokenHash", "otpHash", attempts,
           "expiresAt", "otpExpiresAt", "resendAfter", "ipHash", "createdAt", "updatedAt")
        VALUES (${id}::uuid, ${phone}, ${normalizedPurpose}, ${canReceiveOtp ? existingUser?.id ?? null : null}::uuid,
          ${tokenHash}, ${otpHash}, 0,
          ${expiresAt}, ${otpExpiresAt}, ${resendAfter}, ${ipHash}, ${now}, ${now})
      `;
    });

    if (canReceiveOtp) {
      try {
        await sendKavenegarOtp(phone, code);
      } catch {
        const failedAt = new Date();
        await this.prisma.$executeRaw`
          UPDATE "auth_phone_otp_challenges"
          SET "consumedAt" = ${failedAt}, "consumedReason" = 'DELIVERY_FAILED',
              "deliveryFailedAt" = ${failedAt}, "updatedAt" = ${failedAt}
          WHERE id = ${id}::uuid AND "consumedAt" IS NULL
        `;
        await this.audit.record({
          eventType: 'OTP_DELIVERY_FAILED',
          outcome: 'FAILURE',
          subjectUserId: existingUser?.id ?? null,
          ipAddress: ip,
          metadata: { purpose: normalizedPurpose },
        });
        throw new ServiceUnavailableException('ارسال پیامک تأیید ناموفق بود.');
      }
    }

    await this.audit.record({
      eventType: 'OTP_REQUESTED',
      outcome: 'SUCCESS',
      subjectUserId: canReceiveOtp ? existingUser?.id ?? null : null,
      ipAddress: ip,
      metadata: { purpose: normalizedPurpose },
    });

    return { token, expiresAt: otpExpiresAt, resendAfter };
  }

  async verify(
    token: string | undefined,
    codeInput: string,
    ip: string | null,
    expectedPurpose: PublicOtpPurpose = 'LOGIN',
    onVerified?: (tx: Prisma.TransactionClient, context: OtpVerifyContext) => Promise<{ userId: string }>,
  ): Promise<{ userId: string; phone: string; createdUser: boolean }> {
    if (!token || !COOKIE_TOKEN_PATTERN.test(token)) {
      throw new UnauthorizedException({
        code: 'OTP_INVALID',
        message: 'کد تأیید اشتباه یا منقضی شده است.',
      });
    }
    const code = toAsciiDigits(typeof codeInput === 'string' ? codeInput : '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) {
      throw new BadRequestException('کد تأیید باید ۶ رقم باشد.');
    }
    const tokenHash = hashToken(token);
    const challengePhoneRows = await this.prisma.$queryRaw<Array<{ phone: string }>>`
      SELECT phone FROM "auth_phone_otp_challenges" WHERE "tokenHash" = ${tokenHash} LIMIT 1
    `;
    const challengePhone = challengePhoneRows[0]?.phone;
    if (!challengePhone) {
      throw new UnauthorizedException({
        code: 'OTP_INVALID',
        message: 'کد تأیید اشتباه یا منقضی شده است.',
      });
    }

    const phoneLimitOk = await this.consumeLimits(
      'auth:otp:verify:phone',
      [challengePhone],
      30,
      15 * 60_000,
    );
    const ipLimitOk = await this.consumeLimits(
      'auth:otp:verify:ip',
      [ip ?? 'unknown'],
      60,
      15 * 60_000,
    );
    if (!phoneLimitOk || !ipLimitOk) {
      throw new HttpException('تعداد تلاش‌ها بیش از حد مجاز است.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const now = new Date();
    const result: VerifyTxResult = await this.prisma.$transaction(async (tx) => {
      // Lock order: phone advisory lock first, challenge row FOR UPDATE second.
      await tx.$queryRaw<Array<{ locked: number }>>`
        WITH lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(hashtextextended(${challengePhone}, 1))
        )
        SELECT COUNT(*)::int AS locked FROM lock
      `;

      const rows = await tx.$queryRaw<ChallengeRow[]>`
        SELECT id::text AS id, "userId", phone, purpose, "otpHash", attempts,
               "expiresAt", "otpExpiresAt", "consumedAt"
        FROM "auth_phone_otp_challenges" WHERE "tokenHash" = ${tokenHash} FOR UPDATE
      `;
      const challenge = rows[0];
      if (!challenge || challenge.consumedAt) return { ok: false, error: 'invalid' };

      // Purpose confusion: never consume or count attempts against a different purpose's code.
      if (challenge.purpose !== expectedPurpose) return { ok: false, error: 'invalid' };

      if (challenge.expiresAt.getTime() <= now.getTime() || challenge.otpExpiresAt.getTime() <= now.getTime()) {
        await tx.$executeRaw`
          UPDATE "auth_phone_otp_challenges"
          SET "consumedAt" = ${now}, "consumedReason" = 'EXPIRED', "updatedAt" = ${now}
          WHERE id = ${challenge.id}::uuid
        `;
        return { ok: false, error: 'expired' };
      }

      if (challenge.attempts >= MAX_ATTEMPTS) {
        await tx.$executeRaw`
          UPDATE "auth_phone_otp_challenges"
          SET "consumedAt" = ${now}, "consumedReason" = 'ATTEMPTS_EXHAUSTED', "updatedAt" = ${now}
          WHERE id = ${challenge.id}::uuid AND "consumedAt" IS NULL
        `;
        return { ok: false, error: 'locked' };
      }

      if (!safeEqualHex(challenge.otpHash, hashCode(challenge.id, challenge.purpose, code))) {
        const nextAttempts = Math.min(MAX_ATTEMPTS, challenge.attempts + 1);
        if (nextAttempts >= MAX_ATTEMPTS) {
          await tx.$executeRaw`
            UPDATE "auth_phone_otp_challenges"
            SET attempts = ${MAX_ATTEMPTS}, "consumedAt" = ${now},
                "consumedReason" = 'ATTEMPTS_EXHAUSTED', "updatedAt" = ${now}
            WHERE id = ${challenge.id}::uuid
          `;
          return { ok: false, error: 'locked' };
        }
        await tx.$executeRaw`
          UPDATE "auth_phone_otp_challenges"
          SET attempts = ${nextAttempts}, "updatedAt" = ${now}
          WHERE id = ${challenge.id}::uuid
        `;
        return { ok: false, error: 'invalid' };
      }

      const consumed = await tx.$executeRaw`
        UPDATE "auth_phone_otp_challenges"
        SET "consumedAt" = ${now}, "consumedReason" = 'VERIFIED', "updatedAt" = ${now}
        WHERE id = ${challenge.id}::uuid AND "consumedAt" IS NULL
      `;
      if (consumed !== 1) return { ok: false, error: 'invalid' };

      if (onVerified) {
        const created = await onVerified(tx, { phone: challenge.phone, challengeUserId: challenge.userId });
        return { ok: true, userId: created.userId, phone: challenge.phone, createdUser: !challenge.userId };
      }

      // Default LOGIN resolution (strict USER-only rule).
      const existing = challenge.userId
        ? await tx.user.findFirst({ where: { id: challenge.userId, phone: challenge.phone }, select: { id: true, status: true, deletedAt: true, platformRole: true } })
        : await tx.user.findUnique({ where: { phone: challenge.phone }, select: { id: true, status: true, deletedAt: true, platformRole: true } });

      if (existing) {
        if (
          existing.status !== 'ACTIVE' ||
          existing.deletedAt !== null ||
          existing.platformRole !== 'USER'
        ) {
          return { ok: false, error: 'invalid' };
        }
        return { ok: true, userId: existing.id, phone: challenge.phone, createdUser: false };
      }

      if (expectedPurpose !== 'LOGIN') return { ok: false, error: 'invalid' };

      const created = await tx.user.create({
        data: {
          phone: challenge.phone,
          status: 'ACTIVE',
          platformRole: 'USER',
          phoneVerifiedAt: now,
        },
        select: { id: true },
      });
      await this.audit.record(
        {
          eventType: 'USER_REGISTERED',
          outcome: 'SUCCESS',
          actorUserId: created.id,
          subjectUserId: created.id,
          ipAddress: ip,
          metadata: { method: 'otp' },
        },
        tx,
      );
      return { ok: true, userId: created.id, phone: challenge.phone, createdUser: true };
    });

    if (!result.ok) {
      if (result.error === 'expired') {
        throw new UnauthorizedException({
          code: 'OTP_EXPIRED',
          message: 'مهلت کد تأیید به پایان رسیده است.',
        });
      }
      if (result.error === 'locked') {
        await this.audit.record({
          eventType: 'OTP_VERIFY_FAILED',
          outcome: 'FAILURE',
          ipAddress: ip,
          metadata: { reason: 'ATTEMPTS_EXHAUSTED', purpose: expectedPurpose },
        });
        throw new HttpException('تعداد تلاش‌ها بیش از حد مجاز است.', HttpStatus.TOO_MANY_REQUESTS);
      }
      await this.audit.record({
        eventType: 'OTP_VERIFY_FAILED',
        outcome: 'FAILURE',
        ipAddress: ip,
        metadata: { reason: 'INVALID_CODE', purpose: expectedPurpose },
      });
      throw new UnauthorizedException({
        code: 'OTP_INVALID',
        message: 'کد تأیید اشتباه یا منقضی شده است.',
      });
    }

    await this.audit.record({
      eventType: 'OTP_VERIFIED',
      outcome: 'SUCCESS',
      actorUserId: result.userId,
      subjectUserId: result.userId,
      ipAddress: ip,
      metadata: { purpose: expectedPurpose },
    });

    return { userId: result.userId, phone: result.phone, createdUser: result.createdUser };
  }
}
