import type { AuthResult, MeResponse } from "@/lib/api/contracts";
import { ApiError, apiRequest } from "@/lib/api/client";
import { availableWorkspaces, roleAwareNextPath, safeNextPath } from "@/lib/auth/redirect";

export interface RouterLike {
  replace: (href: string) => void;
  refresh: () => void;
}

export async function fetchMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>("/auth/me");
}

/**
 * Post-authentication navigation. Never trusts a client-selected role:
 * - If MFA is still required, routes to enrollment or TOTP challenge first.
 * - Otherwise resolves permissions/memberships from GET /auth/me on the server.
 * - If no explicit next was requested and the verified account has multiple
 *   workspaces, routes to /select-workspace (which re-verifies from server).
 */
export async function completeAuthNavigation(
  router: RouterLike,
  result: Pick<AuthResult, "mfaRequired" | "mfaEnrolled">,
  rawNext: string | null | undefined,
  options: { defaultNext?: string; adminOnly?: boolean } = {},
): Promise<void> {
  const defaultNext = options.defaultNext ?? (options.adminOnly ? "/admin" : "/buyer");
  const safeNext = safeNextPath(rawNext, defaultNext);

  if (result.mfaRequired) {
    const target = result.mfaEnrolled ? "/mfa/challenge" : "/mfa/enroll";
    router.replace(`${target}?next=${encodeURIComponent(safeNext)}`);
    return;
  }

  const me = await fetchMe();
  if (me.mfa.pending) {
    const target = me.mfa.enrolled ? "/mfa/challenge" : "/mfa/enroll";
    router.replace(`${target}?next=${encodeURIComponent(safeNext)}`);
    return;
  }

  if (options.adminOnly && !me.permissions.includes("admin:access")) {
    throw new ApiError(
      "این حساب مجوز دسترسی به فضای مدیریت پلتفرم را ندارد. لطفاً با حساب مدیریتی وارد شوید.",
      403,
      "ADMIN_ACCESS_DENIED",
    );
  }

  const requestedExplicit = typeof rawNext === "string" && rawNext.trim().length > 0;
  const workspaces = availableWorkspaces(me);
  if (!requestedExplicit && !options.adminOnly && workspaces.length > 1) {
    router.replace(`/select-workspace?next=${encodeURIComponent(safeNext)}`);
    router.refresh();
    return;
  }

  router.replace(roleAwareNextPath(safeNext, me, defaultNext));
  router.refresh();
}

/**
 * Redirects browser to the appropriate auth recovery page on 401 / MFA-pending
 * responses. Returns true when navigation was triggered (caller should stop).
 */
export function redirectOnSessionSecurityError(cause: unknown, loginPath = "/login"): boolean {
  if (typeof window === "undefined" || !(cause instanceof ApiError)) return false;
  const here = `${window.location.pathname}${window.location.search}`;
  switch (cause.code) {
    case "MFA_CHALLENGE_REQUIRED":
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- auth/session security redirect requires a full browser navigation.
      window.location.href = `/mfa/challenge?next=${encodeURIComponent(here)}`;
      return true;
    case "MFA_REQUIRED":
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- auth/session security redirect requires a full browser navigation.
      window.location.href = `/mfa/enroll?next=${encodeURIComponent(here)}`;
      return true;
    case "ACCOUNT_SUSPENDED":
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- auth/session security redirect requires a full browser navigation.
      window.location.href = "/suspended";
      return true;
    case "SESSION_EXPIRED":
    case "SESSION_REVOKED":
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- auth/session security redirect requires a full browser navigation.
      window.location.href = "/session-expired";
      return true;
    default:
      if (cause.status === 401) {
        window.location.href = loginPath;
        return true;
      }
      return false;
  }
}
