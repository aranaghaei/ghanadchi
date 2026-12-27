import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService, type SessionPrincipal } from './auth.service.js';
import { getSessionCookieName, readCookie } from './cookies.js';
import { ALLOW_MFA_PENDING_KEY, IS_PUBLIC_KEY } from './public.decorator.js';

export interface AuthenticatedRequest extends Request {
  auth?: SessionPrincipal;
}

export function mfaPendingError(principal: SessionPrincipal): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    code: principal.mfaEnrolled ? 'MFA_CHALLENGE_REQUIRED' : 'MFA_REQUIRED',
    message: principal.mfaEnrolled
      ? 'برای ادامه باید کد اپلیکیشن احراز هویت یا کد بازیابی را وارد کنید.'
      : 'برای ادامه باید احراز هویت دو مرحله‌ای را فعال کنید.',
  });
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    let principal = request.auth;
    if (!principal) {
      const token = readCookie(request, getSessionCookieName());
      if (!token || token.length > 128 || !/^[A-Za-z0-9_-]{40,64}$/.test(token)) {
        if (isPublic) return true;
        throw new UnauthorizedException({
          code: 'UNAUTHENTICATED',
          message: 'برای دسترسی به این بخش وارد حساب کاربری شوید.',
        });
      }

      const result = await this.authService.authenticateWithMeta(token);
      if (!('principal' in result)) {
        if (isPublic) return true;
        if (result.reason === 'SUSPENDED') {
          throw new UnauthorizedException({
            code: 'ACCOUNT_SUSPENDED',
            message: 'حساب کاربری شما تعلیق شده است.',
          });
        }
        if (result.reason === 'EXPIRED') {
          throw new UnauthorizedException({
            code: 'SESSION_EXPIRED',
            message: 'نشست شما منقضی شده است. لطفاً دوباره وارد شوید.',
          });
        }
        if (result.reason === 'REVOKED') {
          throw new UnauthorizedException({
            code: 'SESSION_REVOKED',
            message: 'نشست شما پایان یافته است. لطفاً دوباره وارد شوید.',
          });
        }
        throw new UnauthorizedException({
          code: 'UNAUTHENTICATED',
          message: 'برای دسترسی به این بخش وارد حساب کاربری شوید.',
        });
      }
      principal = result.principal;
      request.auth = principal;
    }

    if (principal.mfaPending) {
      const allowPending = this.reflector.getAllAndOverride<boolean>(ALLOW_MFA_PENDING_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (!allowPending && !isPublic) throw mfaPendingError(principal);
    }

    return true;
  }
}
