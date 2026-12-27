import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class CorsOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method.toUpperCase())) return true;

    const origin = request.headers.origin;
    // Non-browser clients may omit Origin. Browser requests are checked against the exact allow-list.
    if (origin && !this.allowedOrigins().has(origin)) {
      throw new ForbiddenException('Request origin is not allowed.');
    }
    return true;
  }

  private allowedOrigins(): Set<string> {
    return new Set(
      (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    );
  }
}
