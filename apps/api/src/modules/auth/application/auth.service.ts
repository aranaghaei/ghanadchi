import {
  BadRequestException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import {
  hashPassword,
  needsPasswordRehash,
  verifyPassword,
  verifyPasswordOrDummy,
} from './password-hasher.js';
import { validatePasswordStrength } from './password-policy.js';
import { normalizeIranPhone, toAsciiDigits, tryNormalizeIranPhone } from './phone.js';
import { generateOpaqueToken, sha256Hex } from './cookies.js';
import { RateLimitService } from './rate-limit.service.js';
import { SecurityAuditService } from './security-audit.service.js';
import { PasswordResetDeliveryService } from './password-reset-delivery.service.js';
import { isPrivilegedPlatformRole } from '../../admin/security/platform-permissions.js';
import type { RequestMeta } from './mfa.service.js';

export { getSessionCookieName } from './cookies.js';

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const PRE_MFA_IDLE_MS = 10 * 60_000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface SessionPrincipal {
  sessionId: string;
  user: {
    id: string;
    email: string | null;
    phone: string | null;
    firstName: string | null;
    lastName: string | null;
    displayName: string | null;
    platformRole: string;
    status: string;
  };
  mfaRequired: boolean;
  mfaEnrolled: boolean;
  mfaVerified: boolean;
  mfaPending: boolean;
  stepUpVerifiedAt: Date | null;
  expiresAt: Date;
  idleExpiresAt: Date;
  createdAt: Date;
  authMethod: string;
}

export interface SessionTokenResult {
  token: string;
  csrfToken: string;
  expiresAt: Date;
  idleExpiresAt: Date;
  mfaRequired: boolean;
  mfaEnrolled: boolean;
  principal: SessionPrincipal;
}

export type AuthFailureReason = 'INVALID' | 'EXPIRED' | 'REVOKED' | 'SUSPENDED';

class ResetTokenInvalidError extends Error {}

function maskIp(ip: string | null): string | null {
  if (!ip) return null;
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.*`;
  }
  const v6 = ip.split(':').filter(Boolean);
  return v6.length ? `${v6.slice(0, 2).join(':')}::*` : null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly audit: SecurityAuditService,
    private readonly resetDelivery: PasswordResetDeliveryService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  private envInt(key: string, fallback: number, min: number, max: number): number {
    const raw = this.config?.get<string | number>(key) ?? process.env[key];
    const value = typeof raw === 'number' ? raw : Number(raw);
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  }

  private idleTtlMs(): number {
    return this.envInt('SESSION_IDLE_TTL_MINUTES', 30, 1, 1440) * 60_000;
  }

  private absoluteTtlMs(): number {
    return this.envInt('SESSION_ABSOLUTE_TTL_HOURS', 12, 1, 720) * 3_600_000;
  }

  private maxConcurrent(): number {
    return this.envInt('SESSION_MAX_CONCURRENT', 5, 1, 50);
  }

  private resetTtlMs(): number {
    return this.envInt('PASSWORD_RESET_TTL_MINUTES', 30, 5, 120) * 60_000;
  }

  private normalizeIdentifier(raw: string): { email: string | null; phone: string | null } {
    const trimmed = raw.trim();
    const phone = tryNormalizeIranPhone(trimmed);
    const email = trimmed.toLowerCase();
    return { phone, email: email.includes('@') ? email : null };
  }

  async login(input: LoginInput, metadata: RequestMeta): Promise<SessionTokenResult> {
    const { email, phone } = this.normalizeIdentifier(input.identifier);
    const normalizedKey = phone ?? email ?? toAsciiDigits(input.identifier.trim()).toLowerCase();

    const idResults = await this.rateLimit.consume('auth:login:id', [normalizedKey], 15 * 60_000);
    const ipResults = await this.rateLimit.consume('auth:login:ip', [metadata.ipAddress ?? 'unknown'], 15 * 60_000);
    const idAttempts = idResults[0]?.attempts ?? 0;
    const ipAttempts = ipResults[0]?.attempts ?? 0;

    const orConditions: Array<{ email: string } | { phone: string }> = [];
    if (email) orConditions.push({ email });
    if (phone) orConditions.push({ phone });
    if (!orConditions.length) orConditions.push({ email: '__invalid__' });

    const user = await this.prisma.user.findFirst({
      where: { deletedAt: null, OR: orConditions },
      include: { totpCredential: { select: { status: true, verifiedAt: true } } },
    });

    if (idAttempts > 10 || ipAttempts > 30) {
      await verifyPasswordOrDummy(input.password, null); // equalize timing
      await this.audit.record({
        eventType: 'AUTH_LOGIN_RATE_LIMITED',
        outcome: 'FAILURE',
        actorUserId: user?.id ?? null,
        subjectUserId: user?.id ?? null,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'نام کاربری یا رمز عبور اشتباه است.',
      });
    }

    const passwordValid = await verifyPasswordOrDummy(input.password, user?.passwordHash);
    if (!user || !passwordValid) {
      await this.audit.record({
        eventType: 'AUTH_LOGIN_FAILED',
        outcome: 'FAILURE',
        actorUserId: user?.id ?? null,
        subjectUserId: user?.id ?? null,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: { reason: 'INVALID_CREDENTIALS' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'نام کاربری یا رمز عبور اشتباه است.',
      });
    }

    // Status is only disclosed after the correct password has been proven.
    if (user.status !== 'ACTIVE' || user.deletedAt !== null) {
      await this.audit.record({
        eventType: 'AUTH_LOGIN_BLOCKED',
        outcome: 'FAILURE',
        actorUserId: user.id,
        subjectUserId: user.id,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: { reason: user.status === 'SUSPENDED' ? 'SUSPENDED' : 'INACTIVE' },
      });
      throw new UnauthorizedException({
        code: user.status === 'SUSPENDED' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_UNAVAILABLE',
        message:
          user.status === 'SUSPENDED'
            ? 'حساب کاربری شما تعلیق شده است. برای اطلاع از علت با پشتیبانی تماس بگیرید.'
            : 'امکان ورود به این حساب وجود ندارد.',
      });
    }

    if (needsPasswordRehash(user.passwordHash)) {
      const upgraded = await hashPassword(input.password);
      await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash: upgraded } });
    }

    await this.rateLimit.reset('auth:login:id', [normalizedKey]);

    const needsMfa =
      isPrivilegedPlatformRole(user.platformRole) || user.totpCredential?.status === 'ACTIVE';
    const created = await this.createSession(user.id, metadata, {
      needsMfa,
      authMethod: 'password',
      touchLogin: true,
    });

    await this.audit.record({
      eventType: needsMfa ? 'AUTH_MFA_REQUIRED' : 'AUTH_LOGIN_SUCCESS',
      outcome: 'SUCCESS',
      actorUserId: user.id,
      subjectUserId: user.id,
      sessionId: created.sessionId,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: { authMethod: 'password' },
    });

    const principal = await this.authenticate(created.token);
    if (!principal) throw new UnauthorizedException('Session could not be established.');

    return {
      token: created.token,
      csrfToken: created.csrfToken,
      expiresAt: created.expiresAt,
      idleExpiresAt: created.idleExpiresAt,
      mfaRequired: principal.mfaPending,
      mfaEnrolled: principal.mfaEnrolled,
      principal,
    };
  }

  async loginWithVerifiedPhone(
    userId: string,
    metadata: RequestMeta,
  ): Promise<SessionTokenResult> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: 'ACTIVE', deletedAt: null },
      include: { totpCredential: { select: { status: true, verifiedAt: true } } },
    });

    // Defense in depth: public SMS OTP may only ever authenticate platform USER accounts.
    if (!user || user.platformRole !== 'USER') {
      await this.audit.record({
        eventType: 'AUTH_OTP_BLOCKED',
        outcome: 'FAILURE',
        actorUserId: user?.id ?? null,
        subjectUserId: user?.id ?? null,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: { reason: 'ROLE_OR_STATUS_INELIGIBLE' },
      });
      throw new UnauthorizedException({
        code: 'OTP_NOT_ALLOWED',
        message: 'ورود با کد پیامکی برای این حساب مجاز نیست.',
      });
    }

    const needsMfa = user.totpCredential?.status === 'ACTIVE';
    const created = await this.createSession(user.id, metadata, {
      needsMfa,
      authMethod: 'otp',
      touchLogin: true,
      verifyPhone: !user.phoneVerifiedAt,
    });

    await this.audit.record({
      eventType: 'AUTH_LOGIN_SUCCESS',
      outcome: 'SUCCESS',
      actorUserId: user.id,
      subjectUserId: user.id,
      sessionId: created.sessionId,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: { authMethod: 'otp' },
    });

    const principal = await this.authenticate(created.token);
    if (!principal) throw new UnauthorizedException('Session could not be established.');

    return {
      token: created.token,
      csrfToken: created.csrfToken,
      expiresAt: created.expiresAt,
      idleExpiresAt: created.idleExpiresAt,
      mfaRequired: principal.mfaPending,
      mfaEnrolled: principal.mfaEnrolled,
      principal,
    };
  }

  private async createSession(
    userId: string,
    metadata: RequestMeta,
    options: { needsMfa: boolean; authMethod: string; touchLogin: boolean; verifyPhone?: boolean },
  ) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.absoluteTtlMs());
    const idleMs = options.needsMfa ? Math.min(PRE_MFA_IDLE_MS, this.idleTtlMs()) : this.idleTtlMs();
    const idleExpiresAt = new Date(Math.min(now.getTime() + idleMs, expiresAt.getTime()));
    const token = generateOpaqueToken();
    const csrfToken = generateOpaqueToken();
    const maxConcurrent = this.maxConcurrent();

    const sessionId = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ locked: number }>>`
        WITH lock AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))
        )
        SELECT COUNT(*)::int AS locked FROM lock
      `;

      const activeWhere = {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        idleExpiresAt: { gt: now },
      };
      const activeCount = await tx.userSession.count({ where: activeWhere });
      if (activeCount >= maxConcurrent) {
        const oldest = await tx.userSession.findMany({
          where: activeWhere,
          orderBy: { createdAt: 'asc' },
          take: activeCount - maxConcurrent + 1,
          select: { id: true },
        });
        if (oldest.length) {
          await tx.userSession.updateMany({
            where: { id: { in: oldest.map((row) => row.id) } },
            data: { revokedAt: now, revokeReason: 'CONCURRENT_LIMIT' },
          });
        }
      }

      const session = await tx.userSession.create({
        data: {
          userId,
          tokenHash: sha256Hex(token),
          csrfTokenHash: sha256Hex(csrfToken),
          ipAddress: metadata.ipAddress?.slice(0, 45) ?? null,
          userAgent: metadata.userAgent?.slice(0, 1000) ?? null,
          expiresAt,
          idleExpiresAt,
          lastUsedAt: now,
          createdAt: now,
          mfaPending: options.needsMfa,
          mfaVerifiedAt: options.needsMfa ? null : now,
          authMethod: options.authMethod,
        },
        select: { id: true },
      });

      if (options.touchLogin || options.verifyPhone) {
        await tx.user.update({
          where: { id: userId },
          data: {
            ...(options.touchLogin ? { lastLoginAt: now } : {}),
            ...(options.verifyPhone ? { phoneVerifiedAt: now } : {}),
          },
        });
      }

      return session.id;
    });

    return { sessionId, token, csrfToken, expiresAt, idleExpiresAt };
  }

  async authenticate(token: string): Promise<SessionPrincipal | null> {
    const result = await this.authenticateWithMeta(token);
    return 'principal' in result ? result.principal : null;
  }

  async authenticateWithMeta(
    token: string,
  ): Promise<{ principal: SessionPrincipal } | { reason: AuthFailureReason }> {
    if (!token || !TOKEN_PATTERN.test(token)) return { reason: 'INVALID' };
    const now = new Date();
    const tokenHash = sha256Hex(token);

    const session = await this.prisma.userSession.findFirst({
      where: { tokenHash },
      include: {
        user: { include: { totpCredential: { select: { status: true, verifiedAt: true } } } },
      },
    });
    if (!session) return { reason: 'INVALID' };
    if (session.revokedAt) return { reason: 'REVOKED' };
    if (session.user.deletedAt || session.user.status === 'SUSPENDED') return { reason: 'SUSPENDED' };
    if (session.user.status !== 'ACTIVE') return { reason: 'INVALID' };
    if (
      session.expiresAt.getTime() <= now.getTime() ||
      session.idleExpiresAt.getTime() <= now.getTime()
    ) {
      return { reason: 'EXPIRED' };
    }
    if (
      session.user.passwordChangedAt &&
      session.createdAt.getTime() < session.user.passwordChangedAt.getTime() - 1000
    ) {
      await this.prisma.userSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'PASSWORD_CHANGED' },
      });
      return { reason: 'REVOKED' };
    }

    let idleExpiresAt = session.idleExpiresAt;
    if (!session.lastUsedAt || now.getTime() - session.lastUsedAt.getTime() > 60_000) {
      idleExpiresAt = new Date(Math.min(now.getTime() + this.idleTtlMs(), session.expiresAt.getTime()));
      await this.prisma.userSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { lastUsedAt: now, idleExpiresAt },
      });
    }

    const totp = session.user.totpCredential;
    const mfaEnrolled = totp?.status === 'ACTIVE';
    const mfaRequired = isPrivilegedPlatformRole(session.user.platformRole) || mfaEnrolled;
    const mfaVerified =
      !mfaRequired ||
      (mfaEnrolled &&
        session.mfaVerifiedAt !== null &&
        (!totp.verifiedAt || session.mfaVerifiedAt.getTime() >= totp.verifiedAt.getTime() - 1000));

    return {
      principal: {
        sessionId: session.id,
        user: {
          id: session.user.id,
          email: session.user.email,
          phone: session.user.phone,
          firstName: session.user.firstName,
          lastName: session.user.lastName,
          displayName: session.user.displayName,
          platformRole: session.user.platformRole,
          status: session.user.status,
        },
        mfaRequired,
        mfaEnrolled,
        mfaVerified,
        mfaPending: mfaRequired && !mfaVerified,
        stepUpVerifiedAt: session.stepUpVerifiedAt,
        expiresAt: session.expiresAt,
        idleExpiresAt,
        createdAt: session.createdAt,
        authMethod: session.authMethod,
      },
    };
  }

  async getSessionCsrfHash(token: string | undefined): Promise<string | null> {
    if (!token || !TOKEN_PATTERN.test(token)) return null;
    const now = new Date();
    const row = await this.prisma.userSession.findFirst({
      where: { tokenHash: sha256Hex(token), revokedAt: null, expiresAt: { gt: now }, idleExpiresAt: { gt: now } },
      select: { csrfTokenHash: true },
    });
    return row?.csrfTokenHash ?? null;
  }

  async bindCsrfTokenToSession(token: string | undefined, csrfToken: string): Promise<boolean> {
    if (!token || !TOKEN_PATTERN.test(token)) return false;
    const now = new Date();
    const updated = await this.prisma.userSession.updateMany({
      where: { tokenHash: sha256Hex(token), revokedAt: null, expiresAt: { gt: now }, idleExpiresAt: { gt: now } },
      data: { csrfTokenHash: sha256Hex(csrfToken) },
    });
    return updated.count === 1;
  }

  async rotateSession(
    sessionId: string,
    userId: string,
    options: { mfaVerifiedAt?: Date | null; stepUpVerifiedAt?: Date | null; revokeReason?: string; preserveMfa?: boolean },
  ): Promise<SessionTokenResult> {
    const now = new Date();
    const existing = await this.prisma.userSession.findFirst({
      where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now }, idleExpiresAt: { gt: now } },
    });
    if (!existing) {
      throw new UnauthorizedException({ code: 'SESSION_EXPIRED', message: 'نشست کاربری منقضی شده است.' });
    }

    const token = generateOpaqueToken();
    const csrfToken = generateOpaqueToken();
    const idleExpiresAt = new Date(Math.min(now.getTime() + this.idleTtlMs(), existing.expiresAt.getTime()));

    await this.prisma.$transaction(async (tx) => {
      await tx.userSession.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: now, revokeReason: options.revokeReason ?? 'ROTATED' },
      });
      await tx.userSession.create({
        data: {
          userId,
          tokenHash: sha256Hex(token),
          csrfTokenHash: sha256Hex(csrfToken),
          ipAddress: existing.ipAddress,
          userAgent: existing.userAgent,
          expiresAt: existing.expiresAt, // never extend absolute lifetime via rotation
          idleExpiresAt,
          lastUsedAt: now,
          createdAt: now,
          mfaPending: options.preserveMfa ? existing.mfaPending : false,
          mfaVerifiedAt: options.mfaVerifiedAt !== undefined ? options.mfaVerifiedAt : existing.mfaVerifiedAt,
          stepUpVerifiedAt:
            options.stepUpVerifiedAt !== undefined ? options.stepUpVerifiedAt : existing.stepUpVerifiedAt,
          authMethod: existing.authMethod,
          rotatedFromId: existing.id,
        },
      });
    });

    const principal = await this.authenticate(token);
    if (!principal) throw new UnauthorizedException('Session could not be rotated.');
    return {
      token,
      csrfToken,
      expiresAt: existing.expiresAt,
      idleExpiresAt,
      mfaRequired: principal.mfaPending,
      mfaEnrolled: principal.mfaEnrolled,
      principal,
    };
  }

  async revokeSession(sessionId: string, userId: string, reason = 'LOGOUT'): Promise<boolean> {
    const result = await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
    return result.count === 1;
  }

  async revokeAllSessions(userId: string, reason: string, exceptSessionId?: string): Promise<number> {
    const result = await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
    return result.count;
  }

  async listSessions(userId: string, currentSessionId: string) {
    const now = new Date();
    const rows = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now }, idleExpiresAt: { gt: now } },
      orderBy: [{ lastUsedAt: 'desc' }, { createdAt: 'desc' }],
      take: 50,
      select: {
        id: true,
        deviceName: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        idleExpiresAt: true,
        mfaVerifiedAt: true,
        authMethod: true,
      },
    });
    return rows.map((row) => ({
      id: row.id,
      deviceName: row.deviceName ?? row.userAgent?.slice(0, 80) ?? null,
      userAgent: row.userAgent,
      ipAddress: maskIp(row.ipAddress),
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
      expiresAt: row.expiresAt,
      idleExpiresAt: row.idleExpiresAt,
      current: row.id === currentSessionId,
      mfaVerified: row.mfaVerifiedAt !== null,
      authMethod: row.authMethod,
    }));
  }

  async getMemberships(userId: string) {
    return this.prisma.organizationMembership.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE', deletedAt: null },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        organizationId: true,
        organization: { select: { id: true, name: true, type: true, status: true } },
      },
    });
  }

  async changePassword(
    userId: string,
    sessionId: string,
    input: { currentPassword: string; newPassword: string },
    meta: RequestMeta,
  ): Promise<SessionTokenResult> {
    await this.rateLimit.assertWithinLimits(
      'auth:password-change',
      [{ value: userId, limit: 10 }],
      15 * 60_000,
      'تعداد تلاش برای تغییر رمز عبور بیش از حد مجاز است.',
    );

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, email: true, phone: true },
    });
    const currentValid = user?.passwordHash
      ? await verifyPassword(input.currentPassword, user.passwordHash)
      : false;
    if (!user || !currentValid) {
      await this.audit.record({
        eventType: 'PASSWORD_CHANGE_FAILED',
        outcome: 'FAILURE',
        actorUserId: userId,
        subjectUserId: userId,
        sessionId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { reason: 'CURRENT_PASSWORD_INVALID' },
      });
      throw new BadRequestException({
        code: 'CURRENT_PASSWORD_INVALID',
        message: 'رمز عبور فعلی اشتباه است.',
      });
    }

    this.assertPasswordPolicy(input.newPassword, { email: user.email, phone: user.phone });
    if (input.newPassword === input.currentPassword) {
      throw new BadRequestException('رمز عبور جدید باید با رمز عبور فعلی متفاوت باشد.');
    }

    const newHash = await hashPassword(input.newPassword);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newHash, passwordChangedAt: now },
      });
      await tx.userSession.updateMany({
        where: { userId, id: { not: sessionId }, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'PASSWORD_CHANGED' },
      });
      await this.audit.record(
        {
          eventType: 'PASSWORD_CHANGED',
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

    return this.rotateSession(sessionId, userId, {
      revokeReason: 'PASSWORD_CHANGE_ROTATION',
      preserveMfa: true,
    });
  }

  async requestPasswordReset(identifierInput: string, meta: RequestMeta): Promise<{ accepted: true; message: string }> {
    const uniform = {
      accepted: true as const,
      message: 'اگر حسابی با این اطلاعات وجود داشته باشد، لینک بازیابی رمز عبور ارسال می‌شود.',
    };

    const identifier = typeof identifierInput === 'string' ? identifierInput.trim() : '';
    const ipBucket = await this.rateLimit.consume('auth:reset:ip', [meta.ipAddress ?? 'unknown'], 60 * 60_000);
    const idBucket = await this.rateLimit.consume('auth:reset:id', [identifier.toLowerCase()], 60 * 60_000);
    const overLimit = (ipBucket[0]?.attempts ?? 0) > 10 || (idBucket[0]?.attempts ?? 0) > 5;
    if (overLimit) {
      await this.audit.record({
        eventType: 'PASSWORD_RESET_RATE_LIMITED',
        outcome: 'FAILURE',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return uniform;
    }

    const { email, phone } = this.normalizeIdentifier(identifier);
    const or: Array<{ email: string } | { phone: string }> = [];
    if (email) or.push({ email });
    if (phone) or.push({ phone });
    const user = or.length
      ? await this.prisma.user.findFirst({
          where: { status: 'ACTIVE', deletedAt: null, OR: or },
          select: { id: true, email: true, phone: true },
        })
      : null;

    await this.audit.record({
      eventType: 'PASSWORD_RESET_REQUESTED',
      outcome: 'SUCCESS',
      subjectUserId: user?.id ?? null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { accountFound: !!user },
    });

    if (!user) return uniform;

    const token = generateOpaqueToken();
    const tokenHash = sha256Hex(token);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.resetTtlMs());

    const created = await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        purpose: 'PASSWORD_RESET',
        tokenHash,
        ipHash: this.audit.hashIp(meta.ipAddress),
        expiresAt,
        createdAt: now,
      },
      select: { id: true },
    });

    try {
      await this.resetDelivery.sendPasswordReset({
        userId: user.id,
        phone: user.phone,
        email: user.email,
        token,
        expiresAt,
      });
    } catch {
      await this.prisma.passwordResetToken.updateMany({
        where: { id: created.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await this.audit.record({
        eventType: 'PASSWORD_RESET_DELIVERY_FAILED',
        outcome: 'FAILURE',
        subjectUserId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return uniform;
    }

    // Supersede older unused reset links only after the new link was delivered.
    await this.prisma.passwordResetToken.updateMany({
      where: { userId: user.id, id: { not: created.id }, consumedAt: null },
      data: { consumedAt: now },
    });

    return uniform;
  }

  async resetPassword(tokenInput: string, newPassword: string, meta: RequestMeta): Promise<void> {
    this.assertPasswordPolicy(newPassword);
    if (typeof tokenInput !== 'string' || !TOKEN_PATTERN.test(tokenInput)) {
      throw new BadRequestException({
        code: 'RESET_TOKEN_INVALID',
        message: 'لینک بازیابی معتبر نیست یا منقضی شده است.',
      });
    }
    const tokenHash = sha256Hex(tokenInput);
    const now = new Date();

    const preview = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { userId: true, consumedAt: true, expiresAt: true, purpose: true },
    });
    if (
      !preview ||
      preview.purpose !== 'PASSWORD_RESET' ||
      preview.consumedAt !== null ||
      preview.expiresAt.getTime() <= now.getTime() ||
      !preview.userId
    ) {
      throw new BadRequestException({
        code: 'RESET_TOKEN_INVALID',
        message: 'لینک بازیابی معتبر نیست یا منقضی شده است.',
      });
    }

    const newHash = await hashPassword(newPassword);
    try {
      await this.prisma.$transaction(async (tx) => {
        // Atomic single-use consume: only one concurrent request can win.
        const consumed = await tx.passwordResetToken.updateMany({
          where: { tokenHash, purpose: 'PASSWORD_RESET', consumedAt: null, expiresAt: { gt: now } },
          data: { consumedAt: now },
        });
        if (consumed.count !== 1) throw new ResetTokenInvalidError();

        const user = await tx.user.findFirst({
          where: { id: preview.userId!, status: 'ACTIVE', deletedAt: null },
          select: { id: true },
        });
        if (!user) throw new ResetTokenInvalidError();

        await tx.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash, passwordChangedAt: now },
        });
        await tx.userSession.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: now, revokeReason: 'PASSWORD_RESET' },
        });
        await this.audit.record(
          {
            eventType: 'PASSWORD_RESET_COMPLETED',
            outcome: 'SUCCESS',
            actorUserId: user.id,
            subjectUserId: user.id,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });
    } catch (error) {
      if (error instanceof ResetTokenInvalidError) {
        await this.audit.record({
          eventType: 'PASSWORD_RESET_FAILED',
          outcome: 'FAILURE',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { reason: 'TOKEN_INVALID_OR_USED' },
        });
        throw new BadRequestException({
          code: 'RESET_TOKEN_INVALID',
          message: 'لینک بازیابی معتبر نیست یا منقضی شده است.',
        });
      }
      throw error;
    }
  }

  assertPasswordPolicy(
    password: unknown,
    context: { email?: string | null; phone?: string | null } = {},
  ): void {
    const result = validatePasswordStrength(password, context);
    if (!result.valid) {
      throw new BadRequestException({
        code: 'WEAK_PASSWORD',
        message: result.errors.join(' '),
      });
    }
  }

  normalizeOtpPhone(value: string): string {
    return normalizeIranPhone(value);
  }
}
