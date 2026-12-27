"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ErrorState, LoadingState } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { apiRequest } from "@/lib/api/client";
import type { MeResponse } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { PERMISSION_LABELS } from "@/lib/auth/permissions";

/**
 * Client-side permission boundary for fine-grained UI rendering. Mirrors (never
 * replaces) backend authorization: /auth/me and every data API enforce server-side.
 */
export function PermissionGate({
  permission,
  children,
}: {
  permission: string;
  children: (context: { me: MeResponse; refreshMe: () => Promise<void> }) => ReactNode;
}) {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<MeResponse>("/auth/me");
      if (result.mfa.pending) {
        const target = result.mfa.enrolled ? "/mfa/challenge" : "/mfa/enroll";
        router.push(`${target}?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setMe(result);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      setError(cause instanceof Error ? cause.message : "دریافت مجوزهای حساب ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-triggered data loading updates request state.
    void load();
  }, [load]);

  if (loading) return <LoadingState label="در حال بررسی مجوزهای دسترسی..." />;

  if (error) {
    return (
      <ErrorState
        title="بررسی دسترسی ناموفق بود"
        description={error}
        action={<Button variant="admin" onClick={() => void load()}>تلاش مجدد</Button>}
      />
    );
  }

  if (!me || !me.permissions.includes(permission)) {
    const label = PERMISSION_LABELS[permission]?.label ?? permission;
    return (
      <div style={{ display: "grid", gap: "var(--space-4)" }}>
        <Alert tone="warning" title="مجوز کافی برای این بخش ندارید">
          برای استفاده از این بخش به مجوز «{label}» ({permission}) نیاز است. هیچ داده‌ای از این بخش بارگذاری نشده و سرور نیز درخواست‌های غیرمجاز را رد می‌کند.
        </Alert>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)" }}>
          <Link href="/admin" className={buttonClasses("admin", "md")}>بازگشت به داشبورد مدیریت</Link>
          <Link href="/access-denied" className={buttonClasses("secondary", "md")}>راهنمای دسترسی</Link>
        </div>
      </div>
    );
  }

  return <>{children({ me, refreshMe: load })}</>;
}
