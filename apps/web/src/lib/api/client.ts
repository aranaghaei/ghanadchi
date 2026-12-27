/**
 * Browser REST client for the Ghanadchi NestJS API (/api/v1).
 *
 * Security invariants:
 * - Session credentials live only in HttpOnly cookies (`credentials: 'include'`).
 * - CSRF tokens are read from the readable CSRF cookie (or memory as a hint) and
 *   sent in `X-CSRF-Token`. Tokens are NEVER persisted in localStorage/sessionStorage.
 * - Unsafe requests bootstrap a pre-authentication CSRF cookie via GET /auth/csrf
 *   and retry once with a fresh token on 403 CSRF_INVALID (e.g. after session rotation).
 */

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly payload?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Retained for non-auth preview callers that still reference the symbol. */
export class ApiNotImplementedError extends Error {
  constructor(public readonly path: string) {
    super(`سرویس «${path}» هنوز در بک‌اند پیاده‌سازی نشده است.`);
    this.name = "ApiNotImplementedError";
  }
}

const CSRF_COOKIE_NAMES = ["__Host-ghanadchi_csrf", "ghanadchi_csrf"] as const;
const CSRF_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

let memoryCsrfToken: string | null = null;
let csrfInFlight: Promise<string> | null = null;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie ? document.cookie.split(";") : [];
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(eq + 1).trim());
    } catch {
      return part.slice(eq + 1).trim();
    }
  }
  return null;
}

export function readCsrfTokenFromCookie(): string | null {
  for (const name of CSRF_COOKIE_NAMES) {
    const value = readCookie(name);
    if (value && CSRF_TOKEN_PATTERN.test(value)) return value;
  }
  return null;
}

async function fetchFreshCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  const payload: unknown = await response.json().catch(() => null);
  const token =
    payload && typeof payload === "object" && "csrfToken" in payload
      ? (payload as { csrfToken?: unknown }).csrfToken
      : undefined;
  if (!response.ok || typeof token !== "string" || !CSRF_TOKEN_PATTERN.test(token)) {
    throw new ApiError("دریافت توکن امنیتی نشست ناموفق بود. اتصال سرویس را بررسی کنید.", response.status || 503);
  }
  memoryCsrfToken = token;
  return token;
}

function fetchSharedCsrfToken(): Promise<string> {
  if (!csrfInFlight) {
    csrfInFlight = fetchFreshCsrfToken().finally(() => {
      csrfInFlight = null;
    });
  }
  return csrfInFlight;
}

async function resolveCsrfToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const fromCookie = readCsrfTokenFromCookie();
    if (fromCookie) {
      memoryCsrfToken = fromCookie;
      return fromCookie;
    }
  }
  try {
    return await fetchSharedCsrfToken();
  } catch (error) {
    if (!forceRefresh && memoryCsrfToken) return memoryCsrfToken;
    throw error;
  }
}

function isUnsafeMethod(method: string): boolean {
  return !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

function extractErrorCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const record = payload as Record<string, unknown>;
  if (typeof record.code === "string" && record.code) return record.code;
  if (record.message && typeof record.message === "object" && !Array.isArray(record.message)) {
    const nested = (record.message as Record<string, unknown>).code;
    if (typeof nested === "string" && nested) return nested;
  }
  return undefined;
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const message = (payload as Record<string, unknown>).message;
    if (typeof message === "string" && message.trim()) return message;
    if (message && typeof message === "object" && !Array.isArray(message)) {
      const nested = (message as Record<string, unknown>).message;
      if (typeof nested === "string" && nested.trim()) return nested;
    }
    if (Array.isArray(message)) {
      return "اطلاعات ارسالی معتبر نیست. لطفاً فیلدهای فرم را بررسی کنید.";
    }
  }
  if (status === 429) return "تعداد تلاش‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره امتحان کنید.";
  if (status >= 500) return "سرویس موقتاً در دسترس نیست. لطفاً کمی بعد تلاش کنید.";
  return "درخواست با خطا مواجه شد. لطفاً دوباره تلاش کنید.";
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  try {
    const text = await response.text();
    return text ? text : undefined;
  } catch {
    return undefined;
  }
}

export async function apiRequest<T = unknown>(
  path: string,
  init?: RequestInit,
  internalRetry = false,
): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const unsafe = isUnsafeMethod(method);
  const headers = new Headers(init?.headers);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (
    unsafe &&
    init?.body !== undefined &&
    init.body !== null &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (unsafe) {
    const csrfToken = await resolveCsrfToken(internalRetry);
    headers.set("X-CSRF-Token", csrfToken);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      method,
      headers,
      credentials: "include",
      cache: init?.cache ?? "no-store",
    });
  } catch {
    throw new ApiError(
      "ارتباط با سرور برقرار نشد. اتصال اینترنت و وضعیت سرویس را بررسی کنید.",
      0,
      "NETWORK_ERROR",
    );
  }

  const body = await parseResponseBody(response);
  const code = extractErrorCode(body);

  if (!response.ok) {
    if (unsafe && !internalRetry && response.status === 403 && code === "CSRF_INVALID") {
      return apiRequest<T>(path, init, true);
    }
    throw new ApiError(extractErrorMessage(body, response.status), response.status, code, body);
  }

  // Keep module hint aligned with rotated session CSRF cookies.
  const latestCookie = readCsrfTokenFromCookie();
  if (latestCookie) memoryCsrfToken = latestCookie;

  return body as T;
}

/** Drops the module CSRF hint (e.g. after logout). Never touches cookies directly. */
export function clearCsrfMemory(): void {
  memoryCsrfToken = null;
}
