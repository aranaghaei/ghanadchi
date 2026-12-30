import { NextResponse, type NextRequest } from "next/server";

/**
 * UX-only navigation guard. Presence of the session cookie is a hint, never proof
 * of authentication or authorization; server workspace layouts verify with the
 * backend /auth/me and NestJS guards enforce on every API call.
 */
const SESSION_COOKIE_NAMES = ["__Host-ghanadchi_session", "ghanadchi_session"] as const;

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) => Boolean(request.cookies.get(name)?.value));
}

function redirectToLogin(request: NextRequest, loginPath: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = loginPath;
  url.search = "";
  url.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(url);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Standalone public admin authentication pages must never loop back to login.
  if (pathname === "/admin/login" || pathname === "/admin/mfa") {
    return NextResponse.next();
  }

  if (!hasSessionCookie(request)) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return redirectToLogin(request, "/admin/login");
    }
    return redirectToLogin(request, "/login");
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/buyer/:path*", "/seller/:path*", "/mfa/:path*", "/select-workspace"],
};
