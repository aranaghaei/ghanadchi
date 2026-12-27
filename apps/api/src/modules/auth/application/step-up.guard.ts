import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './session-auth.guard.js';
import { mfaPendingError } from './session-auth.guard.js';
import { REQUIRE_STEP_UP_KEY } from './step-up.decorator.js';
import { hasFreshStepUp } from './mfa.service.js';

@Injectable()
export class StepUpGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<boolean>(REQUIRE_STEP_UP_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.auth) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'لطفاً وارد حساب کاربری شوید.' });
    }
    if (request.auth.mfaPending) throw mfaPendingError(request.auth);

    if (!hasFreshStepUp(request.auth.stepUpVerifiedAt)) {
      throw new ForbiddenException({
        code: 'STEP_UP_REQUIRED',
        message: 'برای انجام این عملیات حساس، کد تازه اپلیکیشن احراز هویت (تأیید دو مرحله‌ای) لازم است.',
      });
    }
    return true;
  }
}
