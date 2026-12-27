import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';

export function getSessionCookieName(): string {
  return process.env.NODE_ENV === 'production'
    ? '__Host-ghanadchi_session'
    : 'ghanadchi_session';
}

export function getCsrfCookieName(): string {
  return process.env.NODE_ENV === 'production'
    ? '__Host-ghanadchi_csrf'
    : 'ghanadchi_csrf';
}

export function getOtpCookieName(): string {
  return process.env.NODE_ENV === 'production'
    ? '__Host-ghanadchi_otp'
    : 'ghanadchi_otp_challenge';
}

function secureCookies(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0 || part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url'); // 43 chars
}

export function setSessionCookies(
  response: Response,
  session: { token: string; csrfToken: string; expiresAt: Date },
): void {
  const base = {
    secure: secureCookies(),
    sameSite: 'strict' as const,
    path: '/',
  };
  response.cookie(getSessionCookieName(), session.token, {
    ...base,
    httpOnly: true,
    expires: session.expiresAt,
    priority: 'high',
  });
  response.cookie(getCsrfCookieName(), session.csrfToken, {
    ...base,
    httpOnly: false,
    expires: session.expiresAt,
    priority: 'high',
  });
}

export function clearSessionCookies(response: Response): void {
  const base = {
    secure: secureCookies(),
    sameSite: 'strict' as const,
    path: '/',
  };
  response.clearCookie(getSessionCookieName(), { ...base, httpOnly: true });
  response.clearCookie(getCsrfCookieName(), { ...base, httpOnly: false });
}

export function setCsrfCookie(response: Response, csrfToken: string): void {
  response.cookie(getCsrfCookieName(), csrfToken, {
    secure: secureCookies(),
    sameSite: 'strict',
    path: '/',
    httpOnly: false,
    maxAge: 12 * 60 * 60_000,
    priority: 'high',
  });
}

export function setOtpCookie(response: Response, token: string, expiresAt: Date): void {
  response.cookie(getOtpCookieName(), token, {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: 'strict',
    path: '/',
    expires: expiresAt,
    priority: 'high',
  });
}

export function clearOtpCookie(response: Response): void {
  response.clearCookie(getOtpCookieName(), {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: 'strict',
    path: '/',
  });
}
