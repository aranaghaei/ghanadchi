import type { MembershipItem } from "@/lib/api/contracts";

export interface RoleAwareContext {
  platformRole?: string | null;
  permissions?: readonly string[] | null;
  memberships?: readonly MembershipItem[] | null;
}

const BLOCKED_NEXT_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-otp",
  "/mfa",
  "/admin/login",
  "/admin/mfa",
  "/access-denied",
  "/session-expired",
  "/suspended",
];

/**
 * Accepts only same-origin relative paths (single leading slash, no backslashes,
 * no control characters, no protocol-relative URLs). Blocks auth-page loops.
 */
export function safeNextPath(
  raw: string | null | undefined,
  fallback = "/buyer",
  options: { allowAuthPaths?: boolean } = {},
): string {
  const safeFallback = isSafeRelative(fallback, true) ? fallback : "/buyer";
  if (typeof raw !== "string" || !raw) return safeFallback;
  return isSafeRelative(raw, options.allowAuthPaths ?? false) ? raw : safeFallback;
}

function isSafeRelative(value: string, allowAuthPaths: boolean): boolean {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return false;
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  if (value.includes("\\")) return false;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 32 || code === 127) return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(value, "https://ghanadchi.local");
  } catch {
    return false;
  }
  if (parsed.origin !== "https://ghanadchi.local" || !parsed.pathname.startsWith("/")) return false;
  if (parsed.pathname.startsWith("//")) return false;
  if (!allowAuthPaths) {
    for (const prefix of BLOCKED_NEXT_PREFIXES) {
      if (parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`)) return false;
    }
  }
  return true;
}

export function canAccessAdmin(context: RoleAwareContext): boolean {
  return Boolean(context.permissions?.includes("admin:access"));
}

export function canAccessSeller(context: RoleAwareContext): boolean {
  return (context.memberships?.length ?? 0) > 0 || canAccessAdmin(context);
}

export function defaultWorkspaceFor(context: RoleAwareContext): string {
  if (canAccessAdmin(context)) return "/admin";
  return "/buyer";
}

/**
 * Computes a safe post-auth destination constrained by server-verified role,
 * permissions, and active organization memberships. Client-supplied role hints
 * are never consulted.
 */
export function roleAwareNextPath(
  raw: string | null | undefined,
  context: RoleAwareContext,
  fallback?: string,
): string {
  const home = fallback ?? defaultWorkspaceFor(context);
  const candidate = safeNextPath(raw, home);
  const pathname = candidate.split("?")[0] ?? candidate;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname === "/admin/login" || pathname === "/admin/mfa") return home;
    return canAccessAdmin(context) ? candidate : "/access-denied";
  }
  if (pathname === "/seller" || pathname.startsWith("/seller/")) {
    return canAccessSeller(context) ? candidate : "/seller/register";
  }
  return candidate;
}
