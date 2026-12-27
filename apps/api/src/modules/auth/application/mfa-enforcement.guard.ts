import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService, type SessionPrincipal } from './auth.service.js';
import { getSessionCookieName, readCookie } from './cookies.js';
import { ALLOW_MFA_PENDING_KEY, IS_PUBLIC_KEY } from './public.decorator.js';
import { mfaPendingError, type AuthenticatedRequest } from './session-auth.guard.js';

/**
 * Global deny-by-default MFA enforcement. Pre-MFA sessions are restricted to
 * explicitly marked endpoints (login MFA challenge, enrollment, /auth/me, logout).
 */
@Injectable()
export class MfaEnforcementGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest & Request>();

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const allowPending = this.reflector.getAllAndOverride<boolean>(ALLOW_MFA_PENDING_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic || allowPending) return true;

    let principal: SessionPrincipal | undefined = request.auth;
    if (!principal) {
      const token = readCookie(request, getSessionCookieName());
      if (token) {
        principal = (await this.authService.authenticate(token)) ?? undefined;
        if (principal) request.auth = principal;
      }
    }

    if (principal?.mfaPending) throw mfaPendingError(principal);
    return true;
  }
}
