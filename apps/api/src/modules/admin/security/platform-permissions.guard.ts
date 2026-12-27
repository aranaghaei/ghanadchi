import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../../auth/application/session-auth.guard.js';
import { mfaPendingError } from '../../auth/application/session-auth.guard.js';
import { PLATFORM_PERMISSIONS_KEY } from './platform-permissions.decorator.js';
import { hasPlatformPermission, type PlatformPermission } from './platform-permissions.js';

@Injectable()
export class PlatformPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<PlatformPermission[]>(PLATFORM_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.auth) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication is required.' });
    }
    if (request.auth.mfaPending) throw mfaPendingError(request.auth);

    const role = request.auth.user.platformRole;
    if (required.some((permission) => !hasPlatformPermission(role, permission))) {
      throw new ForbiddenException('Insufficient platform permissions.');
    }
    return true;
  }
}
