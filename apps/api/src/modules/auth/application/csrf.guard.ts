import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import {
  getCsrfCookieName,
  getSessionCookieName,
  readCookie,
  sha256Hex,
} from './cookies.js';

const CSRF_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method.toUpperCase())) return true;

    const origin = request.headers.origin;
    if (origin && !this.allowedOrigins().has(origin)) {
      throw new ForbiddenException({ code: 'CSRF_ORIGIN_INVALID', message: 'Request origin is not allowed.' });
    }

    const headerToken = request.headers['x-csrf-token'];
    const csrfHeader = Array.isArray(headerToken) ? headerToken[0] : headerToken;

    const sessionToken = readCookie(request, getSessionCookieName());
    const sessionCsrfHash = await this.authService.getSessionCsrfHash(sessionToken);

    if (sessionCsrfHash) {
      // Session-bound CSRF token stored as SHA-256 hash server-side.
      if (!csrfHeader || !CSRF_TOKEN_PATTERN.test(csrfHeader)) {
        throw new ForbiddenException({
          code: 'CSRF_INVALID',
          message: 'توکن امنیتی درخواست (CSRF) معتبر نیست. صفحه را تازه‌سازی کنید.',
        });
      }
      const actual = Buffer.from(sha256Hex(csrfHeader), 'hex');
      const expected = Buffer.from(sessionCsrfHash, 'hex');
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        throw new ForbiddenException({
          code: 'CSRF_INVALID',
          message: 'توکن امنیتی درخواست (CSRF) معتبر نیست. صفحه را تازه‌سازی کنید.',
        });
      }
      return true;
    }

    // Pre-authentication double-submit CSRF cookie + custom header.
    const cookieCsrf = readCookie(request, getCsrfCookieName());
    if (
      !csrfHeader ||
      !cookieCsrf ||
      !CSRF_TOKEN_PATTERN.test(csrfHeader) ||
      !CSRF_TOKEN_PATTERN.test(cookieCsrf)
    ) {
      throw new ForbiddenException({
        code: 'CSRF_INVALID',
        message: 'توکن امنیتی درخواست (CSRF) الزامی است.',
      });
    }
    const headerBuf = Buffer.from(csrfHeader, 'utf8');
    const cookieBuf = Buffer.from(cookieCsrf, 'utf8');
    if (!timingSafeEqual(headerBuf, cookieBuf)) {
      throw new ForbiddenException({
        code: 'CSRF_INVALID',
        message: 'توکن امنیتی درخواست (CSRF) معتبر نیست.',
      });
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
