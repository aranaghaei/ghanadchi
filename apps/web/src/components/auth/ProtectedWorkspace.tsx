import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { LoadingState } from "@/components/ui/Feedback";
import type { MeResponse } from "@/lib/api/contracts";

type WorkspaceKind = "admin" | "buyer" | "seller";

const SERVER_API_BASE = (
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

const SESSION_COOKIES = ["__Host-ghanadchi_session", "ghanadchi_session"] as const;

function loginUrlFor(workspace: WorkspaceKind, nextPath: string): string {
  const base = workspace === "admin" ? "/admin/login" : "/login";
  return `${base}?next=${encodeURIComponent(nextPath)}`;
}

function errorCodeFrom(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const record = body as Record<string, unknown>;
  if (typeof record.code === "string") return record.code;
  if (record.message && typeof record.message === "object" && !Array.isArray(record.message)) {
    const nested = (record.message as Record<string, unknown>).code;
    if (typeof nested === "string") return nested;
  }
  return undefined;
}

async function WorkspaceSessionGuard({
  workspace,
  children,
}: {
  workspace: WorkspaceKind;
  children: ReactNode;
}) {
  await connection();
  const cookieStore = await cookies();
  const sessionCookiePresent = SESSION_COOKIES.some((name) => Boolean(cookieStore.get(name)?.value));
  const homePath = `/${workspace}`;

  if (!sessionCookiePresent) {
    redirect(loginUrlFor(workspace, homePath));
  }

  const cookieHeader = cookieStore
    .getAll()
    .map((item) => `${item.name}=${item.value}`)
    .join("; ");

  let response: Response;
  try {
    response = await fetch(`${SERVER_API_BASE}/auth/me`, {
      method: "GET",
      headers: { cookie: cookieHeader, accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return (
      <div style={{ maxWidth: "36rem", margin: "4rem auto", padding: "var(--space-6)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)" }}>
        <h1 style={{ fontSize: "var(--text-xl)", fontWeight: 900 }}>سرویس احراز هویت در دسترس نیست</h1>
        <p style={{ marginBlock: "var(--space-3)", color: "var(--foreground-muted)", lineHeight: 1.9 }}>
          ارتباط با سرور احراز هویت برقرار نشد. به دلایل امنیتی بدون تأیید سمت سرور به فضای کاری دسترسی داده نمی‌شود.
        </p>
        <Link href={loginUrlFor(workspace, homePath)} style={{ color: "var(--brand)", fontWeight: 800 }}>
          تلاش مجدد و رفتن به ورود
        </Link>
      </div>
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const code = errorCodeFrom(body);
    if (code === "ACCOUNT_SUSPENDED") redirect("/suspended");
    if (code === "SESSION_EXPIRED" || code === "SESSION_REVOKED") redirect("/session-expired");
    if (response.status === 401) redirect(loginUrlFor(workspace, homePath));
    return (
      <div style={{ maxWidth: "36rem", margin: "4rem auto", padding: "var(--space-6)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)" }}>
        <h1 style={{ fontSize: "var(--text-xl)", fontWeight: 900 }}>امکان تأیید نشست وجود ندارد</h1>
        <p style={{ marginBlock: "var(--space-3)", color: "var(--foreground-muted)", lineHeight: 1.9 }}>
          پاسخ معتبری از سرویس احراز هویت دریافت نشد. لطفاً دوباره وارد حساب کاربری خود شوید.
        </p>
        <Link href={loginUrlFor(workspace, homePath)} style={{ color: "var(--brand)", fontWeight: 800 }}>
          بازگشت به صفحه ورود
        </Link>
      </div>
    );
  }

  const me = body as MeResponse | null;
  if (!me?.user?.id || !Array.isArray(me.permissions) || !Array.isArray(me.memberships) || !me.mfa) {
    redirect(loginUrlFor(workspace, homePath));
  }

  if (me.user.status === "SUSPENDED") redirect("/suspended");

  if (me.mfa.pending) {
    const target = me.mfa.enrolled ? "/mfa/challenge" : "/mfa/enroll";
    redirect(`${target}?next=${encodeURIComponent(homePath)}`);
  }

  if (workspace === "admin" && !me.permissions.includes("admin:access")) {
    redirect("/access-denied");
  }

  if (workspace === "seller" && me.memberships.length === 0 && !me.permissions.includes("admin:access")) {
    redirect(`/seller/register?next=${encodeURIComponent(homePath)}`);
  }

  return (
    <WorkspaceShell role={workspace} user={me.user} permissions={me.permissions} memberships={me.memberships}>
      {children}
    </WorkspaceShell>
  );
}

export function ProtectedWorkspace({
  workspace,
  children,
}: {
  workspace: WorkspaceKind;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div style={{ padding: "4rem 1rem", display: "grid", placeItems: "center" }}>
          <LoadingState label="در حال بررسی نشست و مجوزهای دسترسی..." />
        </div>
      }
    >
      <WorkspaceSessionGuard workspace={workspace}>{children}</WorkspaceSessionGuard>
    </Suspense>
  );
}

async function MfaSessionGuardInner({
  loginPath,
  children,
}: {
  loginPath: string;
  children: ReactNode;
}) {
  await connection();
  const cookieStore = await cookies();
  const sessionCookiePresent = SESSION_COOKIES.some((name) => Boolean(cookieStore.get(name)?.value));
  if (!sessionCookiePresent) redirect(loginPath);

  const cookieHeader = cookieStore
    .getAll()
    .map((item) => `${item.name}=${item.value}`)
    .join("; ");

  let response: Response;
  try {
    response = await fetch(`${SERVER_API_BASE}/auth/me`, {
      method: "GET",
      headers: { cookie: cookieHeader, accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    redirect(loginPath);
  }

  if (response.status === 401) {
    const body: unknown = await response.json().catch(() => null);
    const code = errorCodeFrom(body);
    if (code === "ACCOUNT_SUSPENDED") redirect("/suspended");
    redirect(loginPath);
  }
  if (!response.ok) {
    // Fail closed: do not render MFA challenge/enrollment UI on unexpected errors.
    redirect(loginPath);
  }

  return <>{children}</>;
}

/**
 * Guards /mfa/* pages for authenticated sessions (MFA-pending sessions are
 * allowed because /auth/me is @AllowMfaPending). Anonymous users are sent to
 * `loginPath` (`/admin/login` for admin MFA, `/login` otherwise).
 */
export function MfaSessionGuard({
  loginPath = "/login",
  children,
}: {
  loginPath?: string;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div style={{ padding: "2rem 0" }}>
          <LoadingState label="در حال بررسی نشست..." />
        </div>
      }
    >
      <MfaSessionGuardInner loginPath={loginPath}>{children}</MfaSessionGuardInner>
    </Suspense>
  );
}
