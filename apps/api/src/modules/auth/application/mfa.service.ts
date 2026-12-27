import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { isPrivilegedPlatformRole } from '../../admin/security/platform-permissions.js';
import { TotpService } from './totp.service.js';
import { verifyPassword } from './password-hasher.js';
import { SecurityAuditService } from './security-audit.service.js';

const ENROLLMENT_WINDOW_MS = 15 * 60_000;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECOVERY_CODE_COUNT = 10;

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

function stepUpTtlMs(): number {
  const minutes = Number(process.env.STEP_UP_TTL_MINUTES ?? 5);
  return (Number.isInteger(minutes) && minutes >= 1 && minutes <= 60 ? minutes : 5) * 60_000;
}

export function hasFreshStepUp(stepUpVerifiedAt: Date | null | undefined): boolean {
  return !!stepUpVerifiedAt && Date.now() - stepUpVerifiedAt.getTime() <= stepUpTtlMs();
}

function generateRecoveryCodes(): Array<{ formatted: string; hashInput: string }> {
  const seen = new Set<string>();
  const result: Array<{ formatted: string; hashInput: string }> = [];
  while (result.length < RECOVERY_CODE_COUNT) {
    let raw = '';
    for (let i = 0; i < 10; i += 1) raw += RECOVERY_ALPHABET[randomInt(0, RECOVERY_ALPHABET.length)];
    if (seen.has(raw)) continue;
    seen.add(raw);
    result.push({ formatted: `${raw.slice(0, 5)}-${raw.slice(5)}`, hashInput: raw });
  }
  return result;
}

@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly totp: TotpService,
    private readonly audit: SecurityAuditService,
  ) {}

  async getStatus(userId: string, sessionId?: string) {
    const [user, credential, session, remainingRecoveryCodes] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { platformRole: true } }),
      this.prisma.userTotpCredential.findUnique({
        where: { userId },
        select: { status: true, verifiedAt: true },
      }),
      sessionId
        ? this.prisma.userSession.findUnique({
            where: { id: sessionId },
            select: { mfaVerifiedAt: true },
          })
        : Promise.resolve(null),
      this.prisma.mfaRecoveryCode.count({ where: { userId, consumedAt: null } }),
    ]);

    const enrolled = credential?.status === 'ACTIVE';
    const required = isPrivilegedPlatformRole(user?.platformRole ?? 'USER') || enrolled;
    const status = enrolled ? 'ACTIVE' : credential?.status === 'PENDING' ? 'PENDING' : 'NONE';
    return {
      enabled: enrolled,
      enrolled,
      required,
      status,
      sessionVerified: !!session?.mfaVerifiedAt,
      remainingRecoveryCodes,
    };
  }

  async startEnrollment(
    userId: string,
    sessionId: string,
    input: { currentPassword?: string; sessionMfaSatisfied: boolean; stepUpVerifiedAt: Date | null },
    meta: RequestMeta,
  ): Promise<{ secret: string; otpauthUri: string }> {
    const [user, existing] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, phone: true, passwordHash: true },
      }),
      this.prisma.userTotpCredential.findUnique({ where: { userId } }),
    ]);
    if (!user) throw new BadRequestException('کاربر یافت نشد.');

    if (existing?.status === 'ACTIVE') {
      // A pre-MFA session (attacker with only the password) may never replace an
      // already-enrolled TOTP secret.
      if (!input.sessionMfaSatisfied) {
        throw new ForbiddenException({
          code: 'MFA_CHALLENGE_REQUIRED',
          message: 'برای تغییر تنظیمات دو مرحله‌ای ابتدا کد اپلیکیشن احراز هویت را وارد کنید.',
        });
      }
      const passwordOk =
        typeof input.currentPassword === 'string' &&
        user.passwordHash !== null &&
        (await verifyPassword(input.currentPassword, user.passwordHash));
      if (!hasFreshStepUp(input.stepUpVerifiedAt) && !passwordOk) {
        throw new ForbiddenException({
          code: 'STEP_UP_REQUIRED',
          message: 'برای جایگزینی کلید دو مرحله‌ای، رمز عبور فعلی یا تأیید دو مرحله‌ای تازه الزامی است.',
        });
      }
    }

    const secret = this.totp.generateSecret();
    const secretCiphertext = this.totp.encryptSecret(secret, userId);
    const label = user.email ?? user.phone ?? user.id;

    await this.prisma.userTotpCredential.upsert({
      where: { userId },
      create: { userId, secretCiphertext, status: 'PENDING' },
      update: {
        secretCiphertext,
        status: 'PENDING',
        lastUsedStep: null,
        verifiedAt: null,
        revokedAt: null,
      },
    });

    await this.audit.record({
      eventType: 'MFA_ENROLLMENT_STARTED',
      outcome: 'SUCCESS',
      actorUserId: userId,
      subjectUserId: userId,
      sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { secret, otpauthUri: this.totp.buildOtpAuthUri(secret, label) };
  }

  async verifyEnrollment(
    userId: string,
    sessionId: string,
    codeInput: unknown,
    meta: RequestMeta,
  ): Promise<{ recoveryCodes: string[]; verifiedAt: Date }> {
    const credential = await this.prisma.userTotpCredential.findUnique({ where: { userId } });
    if (!credential || credential.status !== 'PENDING') {
      if (credential?.status === 'ACTIVE') {
        throw new ConflictException({
          code: 'MFA_ALREADY_ENROLLED',
          message: 'احراز هویت دو مرحله‌ای از قبل فعال است.',
        });
      }
      throw new BadRequestException('فرآیند فعال‌سازی دو مرحله‌ای آغاز نشده یا منقضی شده است.');
    }
    if (Date.now() - credential.updatedAt.getTime() > ENROLLMENT_WINDOW_MS) {
      throw new BadRequestException('مهلت فعال‌سازی به پایان رسید. دوباره فرآیند فعال‌سازی را شروع کنید.');
    }

    const secret = this.totp.decryptSecret(credential.secretCiphertext, userId);
    const step = this.totp.verifyCode(codeInput, secret);
    if (step === null) {
      await this.audit.record({
        eventType: 'MFA_ENROLLMENT_FAILED',
        outcome: 'FAILURE',
        actorUserId: userId,
        subjectUserId: userId,
        sessionId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new BadRequestException({
        code: 'MFA_CODE_INVALID',
        message: 'کد اپلیکیشن احراز هویت معتبر نیست.',
      });
    }

    const now = new Date();
    const codes = generateRecoveryCodes();
    await this.prisma.$transaction(async (tx) => {
      const activated = await tx.userTotpCredential.updateMany({
        where: { userId, status: 'PENDING' },
        data: {
          status: 'ACTIVE',
          verifiedAt: now,
          lastUsedStep: BigInt(step),
          revokedAt: null,
        },
      });
      if (activated.count !== 1) throw new ConflictException('MFA enrollment state changed.');

      await tx.mfaRecoveryCode.deleteMany({ where: { userId } });
      await tx.mfaRecoveryCode.createMany({
        data: codes.map((entry) => ({ userId, codeHash: this.totp.hashRecoveryCode(entry.hashInput) })),
      });

      await this.audit.record(
        {
          eventType: 'MFA_ENROLLED',
          outcome: 'SUCCESS',
          actorUserId: userId,
          subjectUserId: userId,
          sessionId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });

    return { recoveryCodes: codes.map((entry) => entry.formatted), verifiedAt: now };
  }

  async verifyChallenge(
    userId: string,
    sessionId: string,
    input: { code?: string; recoveryCode?: string },
    kind: 'CHALLENGE' | 'STEP_UP',
    meta: RequestMeta,
  ): Promise<{ verifiedAt: Date; recoveryCodeUsed: boolean }> {
    const credential = await this.prisma.userTotpCredential.findUnique({ where: { userId } });
    if (!credential || credential.status !== 'ACTIVE') {
      throw new ForbiddenException({
        code: 'MFA_NOT_ENROLLED',
        message: 'ابتدا احراز هویت دو مرحله‌ای را فعال کنید.',
      });
    }

    const now = new Date();
    let recoveryCodeUsed = false;

    if (kind === 'STEP_UP' && !input.code) {
      throw new BadRequestException({
        code: 'MFA_CODE_INVALID',
        message: 'برای تأیید تازه الزامی بودن کد اپلیکیشن احراز هویت لازم است.',
      });
    }

    if (!input.code && input.recoveryCode) {
      const codeHash = this.totp.hashRecoveryCode(input.recoveryCode);
      const consumed = await this.prisma.mfaRecoveryCode.updateMany({
        where: { userId, codeHash, consumedAt: null },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) {
        await this.audit.record({
          eventType: 'MFA_CHALLENGE_FAILED',
          outcome: 'FAILURE',
          actorUserId: userId,
          subjectUserId: userId,
          sessionId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { method: 'recovery' },
        });
        throw new BadRequestException({
          code: 'MFA_CODE_INVALID',
          message: 'کد بازیابی معتبر نیست یا قبلاً استفاده شده است.',
        });
      }
      recoveryCodeUsed = true;
    } else {
      const secret = this.totp.decryptSecret(credential.secretCiphertext, userId);
      const step = this.totp.verifyCode(input.code, secret);
      if (step === null) {
        await this.audit.record({
          eventType: 'MFA_CHALLENGE_FAILED',
          outcome: 'FAILURE',
          actorUserId: userId,
          subjectUserId: userId,
          sessionId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { method: 'totp' },
        });
        throw new BadRequestException({
          code: 'MFA_CODE_INVALID',
          message: 'کد اپلیکیشن احراز هویت معتبر نیست.',
        });
      }

      // Atomic compare-and-advance on lastUsedStep prevents TOTP reuse within the
      // same or overlapping time steps, even under concurrent requests.
      const advanced = await this.prisma.$executeRaw`
        UPDATE "user_totp_credentials"
        SET "lastUsedStep" = ${BigInt(step)}, "updatedAt" = ${now}
        WHERE "userId" = ${userId}::uuid
          AND "status" = 'ACTIVE'
          AND ("lastUsedStep" IS NULL OR "lastUsedStep" < ${BigInt(step)})
      `;
      if (advanced !== 1) {
        await this.audit.record({
          eventType: 'MFA_REPLAY_REJECTED',
          outcome: 'FAILURE',
          actorUserId: userId,
          subjectUserId: userId,
          sessionId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        throw new BadRequestException({
          code: 'MFA_CODE_INVALID',
          message: 'کد اپلیکیشن احراز هویت معتبر نیست یا قبلاً استفاده شده است.',
        });
      }
    }

    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: {
        mfaPending: false,
        mfaVerifiedAt: now,
        stepUpVerifiedAt: recoveryCodeUsed ? null : now,
      },
    });

    await this.audit.record({
      eventType: kind === 'STEP_UP' ? 'MFA_STEP_UP_VERIFIED' : recoveryCodeUsed ? 'MFA_RECOVERY_CODE_USED' : 'MFA_CHALLENGE_VERIFIED',
      outcome: 'SUCCESS',
      actorUserId: userId,
      subjectUserId: userId,
      sessionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { verifiedAt: now, recoveryCodeUsed };
  }

  async disableSelf(
    userId: string,
    sessionId: string,
    meta: RequestMeta,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { platformRole: true } });
    if (!user || isPrivilegedPlatformRole(user.platformRole)) {
      throw new ForbiddenException({
        code: 'MFA_MANDATORY',
        message: 'حساب‌های مدیریتی و پرسنلی موظف به استفاده از احراز هویت دو مرحله‌ای هستند.',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userTotpCredential.updateMany({
        where: { userId },
        data: { status: 'DISABLED', revokedAt: new Date(), lastUsedStep: null },
      });
      await tx.mfaRecoveryCode.deleteMany({ where: { userId } });
      await tx.userSession.updateMany({
        where: { userId, id: { not: sessionId }, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'MFA_DISABLED' },
      });
      await this.audit.record(
        {
          eventType: 'MFA_DISABLED',
          outcome: 'SUCCESS',
          actorUserId: userId,
          subjectUserId: userId,
          sessionId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
  }

  async adminReset(
    targetUserId: string,
    actorUserId: string,
    reason: string,
    meta: RequestMeta,
  ): Promise<void> {
    const target = await this.prisma.user.findFirst({
      where: { id: targetUserId, deletedAt: null },
      select: { id: true, platformRole: true },
    });
    if (!target) throw new BadRequestException('کاربر مورد نظر یافت نشد.');

    await this.prisma.$transaction(async (tx) => {
      await tx.userTotpCredential.updateMany({
        where: { userId: targetUserId },
        data: { status: 'DISABLED', revokedAt: new Date(), lastUsedStep: null },
      });
      await tx.mfaRecoveryCode.deleteMany({ where: { userId: targetUserId } });
      await tx.userSession.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'ADMIN_MFA_RESET' },
      });
      await this.audit.record(
        {
          eventType: 'ADMIN_MFA_RESET',
          outcome: 'SUCCESS',
          actorUserId,
          subjectUserId: targetUserId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { reason: reason.slice(0, 300) },
        },
        tx,
      );
    });
  }
}
