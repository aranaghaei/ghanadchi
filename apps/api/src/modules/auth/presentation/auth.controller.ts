import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Prisma } from '../../../infrastructure/database/generated/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import type { Request, Response } from 'express';
import { AuthService } from '../application/auth.service.js';
import { SessionAuthGuard, type AuthenticatedRequest } from '../application/session-auth.guard.js';
import { OtpService } from '../application/otp.service.js';
import { MfaService } from '../application/mfa.service.js';
import { SecurityAuditService } from '../application/security-audit.service.js';
import { hashPassword } from '../application/password-hasher.js';
import { LoginDto } from './login.dto.js';
import { Public, AllowMfaPending } from '../application/public.decorator.js';
import { RequireStepUp } from '../application/step-up.decorator.js';
import { StepUpGuard } from '../application/step-up.guard.js';
import { NoStoreInterceptor } from '../application/no-store.interceptor.js';
import {
  clearOtpCookie,
  clearSessionCookies,
  generateOpaqueToken,
  getOtpCookieName,
  getSessionCookieName,
  readCookie,
  setCsrfCookie,
  setOtpCookie,
  setSessionCookies,
} from '../application/cookies.js';
import { platformPermissionsForRole } from '../../admin/security/platform-permissions.js';

class RequestOtpDto {
  @IsString()
  @Length(8, 24)
  phone!: string;

  @IsOptional()
  @IsIn(['LOGIN', 'REGISTER'])
  purpose?: 'LOGIN' | 'REGISTER';
}

class VerifyOtpDto {
  @IsString()
  @Matches(/^[0-9۰-۹٠-٩]{6}$/)
  code!: string;
}

class RegisterDto {
  @IsString()
  @Matches(/^[0-9۰-۹٠-٩]{6}$/)
  code!: string;

  @IsString()
  @Length(12, 128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  displayName?: string;
}

class ForgotPasswordDto {
  @IsString()
  @Length(3, 254)
  identifier!: string;
}

class ResetPasswordDto {
  @IsString()
  @Length(10, 200)
  token!: string;

  @IsString()
  @Length(12, 128)
  password!: string;
}

class ChangePasswordDto {
  @IsString()
  @Length(1, 128)
  currentPassword!: string;

  @IsString()
  @Length(12, 128)
  newPassword!: string;
}

class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  displayName?: string;
}

class MfaEnrollDto {
  @IsOptional()
  @IsString()
  @Length(1, 128)
  currentPassword?: string;
}

class MfaCodeDto {
  @IsString()
  @Length(6, 16)
  code!: string;
}

class MfaChallengeDto {
  @IsOptional()
  @IsString()
  @Length(6, 16)
  code?: string;

  @IsOptional()
  @IsString()
  @Length(8, 24)
  recoveryCode?: string;
}

function requestMeta(request: Request): { ipAddress: string | null; userAgent: string | null } {
  return {
    ipAddress: request.ip ?? request.socket.remoteAddress ?? null,
    userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
  };
}

function cleanName(value: string | undefined, max: number): string | null {
  if (typeof value !== 'string') return null;

  const cleaned = Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('')
    .trim()
    .slice(0, max);

  return cleaned || null;
}

@Controller('auth')
@UseInterceptors(NoStoreInterceptor)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
    private readonly mfaService: MfaService,
    private readonly audit: SecurityAuditService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(body, requestMeta(request));
    setSessionCookies(response, result);
    return {
      user: result.principal.user,
      expiresAt: result.expiresAt,
      mfaRequired: result.mfaRequired,
      mfaEnrolled: result.mfaEnrolled,
    };
  }

  @Public()
  @Get('csrf')
  async getCsrfToken(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const csrfToken = generateOpaqueToken();
    const sessionToken = readCookie(request, getSessionCookieName());
    await this.authService.bindCsrfTokenToSession(sessionToken, csrfToken);
    setCsrfCookie(response, csrfToken);
    return { csrfToken };
  }

  @Public()
  @Post('otp/request')
  @HttpCode(HttpStatus.ACCEPTED)
  async requestOtp(
    @Body() body: RequestOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.otpService.request(body.phone, requestMeta(request).ipAddress, body.purpose ?? 'LOGIN');
    setOtpCookie(response, result.token, result.expiresAt);
    return {
      accepted: true,
      expiresInSeconds: Math.max(0, Math.floor((result.expiresAt.getTime() - Date.now()) / 1000)),
      resendAfterSeconds: Math.max(0, Math.floor((result.resendAfter.getTime() - Date.now()) / 1000)),
      message: 'در صورت امکان دریافت کد، پیامک تأیید برای شماره همراه ارسال می‌شود.',
    };
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body() body: VerifyOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const meta = requestMeta(request);
    const token = readCookie(request, getOtpCookieName());
    const verified = await this.otpService.verify(token, body.code, meta.ipAddress, 'LOGIN');
    const result = await this.authService.loginWithVerifiedPhone(verified.userId, meta);
    clearOtpCookie(response);
    setSessionCookies(response, result);
    return {
      user: result.principal.user,
      expiresAt: result.expiresAt,
      mfaRequired: result.mfaRequired,
      mfaEnrolled: result.mfaEnrolled,
    };
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.OK)
  async register(
    @Body() body: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const meta = requestMeta(request);
    this.authService.assertPasswordPolicy(body.password);
    const passwordHash = await hashPassword(body.password);
    const token = readCookie(request, getOtpCookieName());

    const verified = await this.otpService.verify(
      token,
      body.code,
      meta.ipAddress,
      'REGISTER',
      async (tx, context) => {
        this.authService.assertPasswordPolicy(body.password, { phone: context.phone });
        const existing = await tx.user.findUnique({
          where: { phone: context.phone },
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException({
            code: 'PHONE_ALREADY_REGISTERED',
            message: 'با این شماره امکان ثبت‌نام نیست.',
          });
        }

        const firstName = cleanName(body.firstName, 100);
        const lastName = cleanName(body.lastName, 100);
        const displayName =
          cleanName(body.displayName, 160) ??
          ([firstName, lastName].filter(Boolean).join(' ').trim() || null);
        const now = new Date();

        try {
          const created = await tx.user.create({
            data: {
              phone: context.phone,
              status: 'ACTIVE',
              platformRole: 'USER',
              phoneVerifiedAt: now,
              passwordHash,
              passwordChangedAt: now,
              firstName,
              lastName,
              displayName,
            },
            select: { id: true },
          });
          await this.audit.record(
            {
              eventType: 'USER_REGISTERED',
              outcome: 'SUCCESS',
              actorUserId: created.id,
              subjectUserId: created.id,
              ipAddress: meta.ipAddress,
              userAgent: meta.userAgent,
              metadata: { method: 'otp-register' },
            },
            tx,
          );
          return { userId: created.id };
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new ConflictException({
              code: 'PHONE_ALREADY_REGISTERED',
              message: 'با این شماره امکان ثبت‌نام نیست.',
            });
          }
          throw error;
        }
      },
    );

    const result = await this.authService.loginWithVerifiedPhone(verified.userId, meta);
    clearOtpCookie(response);
    setSessionCookies(response, result);
    return {
      user: result.principal.user,
      expiresAt: result.expiresAt,
      mfaRequired: result.mfaRequired,
      mfaEnrolled: result.mfaEnrolled,
    };
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(@Body() body: ForgotPasswordDto, @Req() request: Request) {
    return this.authService.requestPasswordReset(body.identifier, requestMeta(request));
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body() body: ResetPasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.resetPassword(body.token, body.password, requestMeta(request));
    clearSessionCookies(response);
    return {
      success: true,
      message: 'رمز عبور شما با موفقیت تغییر کرد. اکنون می‌توانید با رمز عبور جدید وارد شوید.',
    };
  }

  @Post('password/change')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  async changePassword(
    @Body() body: ChangePasswordDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.changePassword(
      request.auth!.user.id,
      request.auth!.sessionId,
      body,
      requestMeta(request),
    );
    setSessionCookies(response, result);
    return {
      user: result.principal.user,
      expiresAt: result.expiresAt,
      message: 'رمز عبور با موفقیت تغییر کرد و سایر نشست‌های فعال پایان یافتند.',
    };
  }

  @Get('mfa/status')
  @UseGuards(SessionAuthGuard)
  @AllowMfaPending()
  async mfaStatus(@Req() request: AuthenticatedRequest) {
    const status = await this.mfaService.getStatus(request.auth!.user.id, request.auth!.sessionId);
    return {
      ...status,
      mfaPending: request.auth!.mfaPending,
      mfaVerified: request.auth!.mfaVerified,
    };
  }

  @Post('mfa/enroll')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  @AllowMfaPending()
  async mfaEnroll(
    @Body() body: MfaEnrollDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.mfaService.startEnrollment(
      request.auth!.user.id,
      request.auth!.sessionId,
      {
        currentPassword: body.currentPassword,
        sessionMfaSatisfied: !request.auth!.mfaPending,
        stepUpVerifiedAt: request.auth!.stepUpVerifiedAt,
      },
      requestMeta(request),
    );
  }

  @Post('mfa/enroll/verify')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  @AllowMfaPending()
  async mfaEnrollVerify(
    @Body() body: MfaCodeDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const verified = await this.mfaService.verifyEnrollment(
      request.auth!.user.id,
      request.auth!.sessionId,
      body.code,
      requestMeta(request),
    );
    const rotated = await this.authService.rotateSession(
      request.auth!.sessionId,
      request.auth!.user.id,
      {
        mfaVerifiedAt: verified.verifiedAt,
        stepUpVerifiedAt: verified.verifiedAt,
        revokeReason: 'MFA_ENROLLED_ROTATION',
      },
    );
    setSessionCookies(response, rotated);
    return {
      verified: true,
      recoveryCodes: verified.recoveryCodes,
      expiresAt: rotated.expiresAt,
    };
  }

  @Post('mfa/challenge')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  @AllowMfaPending()
  async mfaChallenge(
    @Body() body: MfaChallengeDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!body.code && !body.recoveryCode) {
      throw new BadRequestException('کد اپلیکیشن احراز هویت یا کد بازیابی را وارد کنید.');
    }
    const verified = await this.mfaService.verifyChallenge(
      request.auth!.user.id,
      request.auth!.sessionId,
      { code: body.code, recoveryCode: body.recoveryCode },
      'CHALLENGE',
      requestMeta(request),
    );
    const rotated = await this.authService.rotateSession(
      request.auth!.sessionId,
      request.auth!.user.id,
      {
        mfaVerifiedAt: verified.verifiedAt,
        // Recovery codes never grant step-up authorization for sensitive actions.
        stepUpVerifiedAt: verified.recoveryCodeUsed ? null : verified.verifiedAt,
        revokeReason: 'MFA_CHALLENGE_ROTATION',
      },
    );
    setSessionCookies(response, rotated);
    return {
      verified: true,
      recoveryCodeUsed: verified.recoveryCodeUsed,
      expiresAt: rotated.expiresAt,
    };
  }

  @Post('mfa/step-up')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  async mfaStepUp(@Body() body: MfaCodeDto, @Req() request: AuthenticatedRequest) {
    const verified = await this.mfaService.verifyChallenge(
      request.auth!.user.id,
      request.auth!.sessionId,
      { code: body.code },
      'STEP_UP',
      requestMeta(request),
    );
    const ttlMinutes = Number(process.env.STEP_UP_TTL_MINUTES ?? 5) || 5;
    return {
      verified: true,
      stepUpExpiresAt: new Date(verified.verifiedAt.getTime() + ttlMinutes * 60_000),
    };
  }

  @Post('mfa/disable')
  @HttpCode(HttpStatus.OK)
  @RequireStepUp()
  @UseGuards(SessionAuthGuard, StepUpGuard)
  async mfaDisable(@Req() request: AuthenticatedRequest) {
    await this.mfaService.disableSelf(
      request.auth!.user.id,
      request.auth!.sessionId,
      requestMeta(request),
    );
    return { success: true, message: 'احراز هویت دو مرحله‌ای غیرفعال شد.' };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionAuthGuard)
  @AllowMfaPending()
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.revokeSession(request.auth!.sessionId, request.auth!.user.id, 'LOGOUT');
    await this.audit.record({
      eventType: 'AUTH_LOGOUT',
      outcome: 'SUCCESS',
      actorUserId: request.auth!.user.id,
      sessionId: request.auth!.sessionId,
      ipAddress: requestMeta(request).ipAddress,
      userAgent: requestMeta(request).userAgent,
    });
    clearSessionCookies(response);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  @AllowMfaPending()
  async logoutAll(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.revokeAllSessions(request.auth!.user.id, 'LOGOUT_ALL');
    await this.audit.record({
      eventType: 'AUTH_LOGOUT_ALL',
      outcome: 'SUCCESS',
      actorUserId: request.auth!.user.id,
      sessionId: request.auth!.sessionId,
      ipAddress: requestMeta(request).ipAddress,
      userAgent: requestMeta(request).userAgent,
    });
    clearSessionCookies(response);
    return { success: true };
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  @AllowMfaPending()
  async me(@Req() request: AuthenticatedRequest) {
    const auth = request.auth!;
    const memberships = await this.authService.getMemberships(auth.user.id);
    return {
      user: auth.user,
      platformRole: auth.user.platformRole,
      permissions: platformPermissionsForRole(auth.user.platformRole),
      mfa: {
        required: auth.mfaRequired,
        enrolled: auth.mfaEnrolled,
        verified: auth.mfaVerified,
        pending: auth.mfaPending,
      },
      session: {
        id: auth.sessionId,
        expiresAt: auth.expiresAt,
        idleExpiresAt: auth.idleExpiresAt,
        createdAt: auth.createdAt,
        authMethod: auth.authMethod,
        stepUpVerifiedAt: auth.stepUpVerifiedAt,
      },
      memberships,
    };
  }

  @Patch('me/profile')
  @UseGuards(SessionAuthGuard)
  async updateProfile(@Body() body: UpdateProfileDto, @Req() request: AuthenticatedRequest) {
    const data: { firstName?: string | null; lastName?: string | null; displayName?: string | null } = {};
    if (body.firstName !== undefined) data.firstName = cleanName(body.firstName, 100);
    if (body.lastName !== undefined) data.lastName = cleanName(body.lastName, 100);
    if (body.displayName !== undefined) data.displayName = cleanName(body.displayName, 160);

    const updated = await this.prisma.user.update({
      where: { id: request.auth!.user.id },
      data,
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        displayName: true,
        platformRole: true,
        status: true,
      },
    });
    await this.audit.record({
      eventType: 'PROFILE_UPDATED',
      outcome: 'SUCCESS',
      actorUserId: updated.id,
      sessionId: request.auth!.sessionId,
      ipAddress: requestMeta(request).ipAddress,
      userAgent: requestMeta(request).userAgent,
      metadata: { fields: Object.keys(data) },
    });
    return { user: updated };
  }

  @Get('sessions')
  @UseGuards(SessionAuthGuard)
  async sessions(@Req() request: AuthenticatedRequest) {
    const items = await this.authService.listSessions(request.auth!.user.id, request.auth!.sessionId);
    return { sessions: items };
  }

  @Delete('sessions/:id')
  @UseGuards(SessionAuthGuard)
  async revokeSessionById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const userId = request.auth!.user.id;
    const revoked = await this.authService.revokeSession(id, userId, 'REVOKED_BY_USER');
    if (!revoked) throw new NotFoundException('نشست مورد نظر یافت نشد.');

    const isCurrent = id === request.auth!.sessionId;
    if (isCurrent) clearSessionCookies(response);

    await this.audit.record({
      eventType: 'SESSION_REVOKED',
      outcome: 'SUCCESS',
      actorUserId: userId,
      sessionId: id,
      ipAddress: requestMeta(request).ipAddress,
      userAgent: requestMeta(request).userAgent,
      metadata: { currentSession: isCurrent },
    });
    return { success: true };
  }
}
