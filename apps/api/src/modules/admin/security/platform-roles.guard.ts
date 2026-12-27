import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { PLATFORM_ROLES_KEY, type PlatformRoleName } from './platform-roles.decorator.js';

@Injectable()
export class PlatformRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<PlatformRoleName[]>(PLATFORM_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.auth || request.auth.mfaPending || !required.includes(request.auth.user.platformRole as PlatformRoleName)) {
      throw new ForbiddenException('Insufficient platform permissions.');
    }
    return true;
  }
}
