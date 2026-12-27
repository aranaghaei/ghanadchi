"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { RolesMatrixTable } from "./RolesAdminPanel";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Badge, LoadingState } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { apiRequest } from "@/lib/api/client";
import type { AdminContextResponse, MeResponse } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { ALL_PLATFORM_PERMISSIONS, PERMISSION_LABELS, roleLabel } from "@/lib/auth/permissions";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

function AccessControlContent({ me }: { me: MeResponse }) {
  const [context, setContext] = useState<AdminContextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadContext = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<AdminContextResponse>("/admin/context");
      setContext(result);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      setError(cause instanceof Error ? cause.message : "دریافت وضعیت دسترسی سرور ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-triggered data loading updates request state.
    void loadContext();
  }, [loadContext]);

  const grantedPermissions = context?.permissions ?? me.permissions;

  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>هویت و مجوزهای فعلی شما در سرور</h2>
            <p className={styles.panelSubtitle}>
              مستقیماً از دو نقطه انتهایی محافظت‌شده <code dir="ltr">GET /auth/me</code> و <code dir="ltr">GET /admin/context</code> خوانده شده است.
            </p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => void loadContext()} disabled={loading}>
            به‌روزرسانی
          </Button>
        </div>

        {loading && !context && <LoadingState label="در حال استعلام مجوزها از سرور..." />}
        {error && <Alert tone="danger">{error}</Alert>}

        <div className={styles.detailList}>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>نقش سیستمی پلتفرم</span>
            <Badge tone="brand">{roleLabel(me.platformRole)}</Badge>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>وضعیت احراز هویت دومرحله‌ای نشست فعلی</span>
            <Badge tone={(context?.mfa.verified ?? me.mfa.verified) ? "success" : "warning"}>
              {(context?.mfa.verified ?? me.mfa.verified) ? "تأییدشده" : "تأیید نشده"}
            </Badge>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>تأیید اضافی (Step-up) فعال تا</span>
            <strong>
              {me.session.stepUpVerifiedAt
                ? `آخرین تأیید: ${formatJalaliDateTime(me.session.stepUpVerifiedAt)}`
                : "در این نشست تأیید اضافی ثبت نشده"}
            </strong>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>عضویت‌های سازمانی (مجزا از نقش سیستمی)</span>
            <strong>{toPersianDigits(me.memberships.length)} عضویت فعال</strong>
          </div>
        </div>

        {me.memberships.length > 0 && (
          <div style={{ marginBlockStart: "var(--space-4)" }}>
            <h3 style={{ fontSize: "var(--text-sm)", marginBlockEnd: "var(--space-2)" }}>سازمان‌های عضو</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
              {me.memberships.map((item) => (
                <Badge key={item.id} tone="neutral">{item.organization.name} ({item.role})</Badge>
              ))}
            </div>
          </div>
        )}

        <div style={{ marginBlockStart: "var(--space-5)" }}>
          <h3 style={{ fontSize: "var(--text-base)", marginBlockEnd: "var(--space-3)" }}>
            مجوزهای اعطاشده به نقش شما ({toPersianDigits(grantedPermissions.length)} از {toPersianDigits(ALL_PLATFORM_PERMISSIONS.length)})
          </h3>
          {grantedPermissions.length === 0 ? (
            <Alert tone="warning">این حساب هیچ مجوز پلتفرمی ندارد.</Alert>
          ) : (
            <div style={{ display: "grid", gap: "var(--space-2)", gridTemplateColumns: "repeat(auto-fill, minmax(16rem, 1fr))" }}>
              {ALL_PLATFORM_PERMISSIONS.filter((p) => grantedPermissions.includes(p)).map((permission) => (
                <div key={permission} style={{ padding: "var(--space-3)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", background: "var(--surface-muted)" }}>
                  <strong style={{ display: "block", fontSize: "var(--text-sm)" }}>{PERMISSION_LABELS[permission]?.label}</strong>
                  <span style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlock: "0.25rem" }}>
                    {PERMISSION_LABELS[permission]?.description}
                  </span>
                  <code dir="ltr" style={{ fontSize: "0.72rem" }}>{permission}</code>
                </div>
              ))}
            </div>
          )}
          {!grantedPermissions.includes("admin:users:manage") && (
            <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-3)" }}>
              مجوزهایی که در فهرست بالا نیستند از طریق مستقیم API نیز توسط سرور با خطای ۴۰۳ رد می‌شوند (اصل منع پیش‌فرض و کمترین سطح دسترسی).
            </p>
          )}
        </div>

        <div className={styles.actionRow}>
          <Link href="/admin/roles" className={buttonClasses("admin", "md")}>مشاهده و تغییر نقش‌ها</Link>
          <Link href="/admin/security" className={buttonClasses("secondary", "md")}>امنیت حساب و نشست‌ها</Link>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>ماتریس کامل دسترسی نقش‌ها</h2>
            <p className={styles.panelSubtitle}>
              مقایسه ۷ نقش سیستمی در برابر ۱۴ مجوز پلتفرم (فقط نمایش؛ مرجع نهایی کد سمت سرور است).
            </p>
          </div>
        </div>
        <RolesMatrixTable />
        <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockEnd: 0 }}>
          دسترسی به فضای خریدار و فروشنده از عضویت سازمانی و نقش‌های دامنه کسب‌وکار تعیین می‌شود و با نقش‌های سیستمی فوق قاطی نمی‌شود.
        </p>
      </section>
    </div>
  );
}

export function AccessControlPanel() {
  return (
    <PermissionGate permission="admin:access">
      {({ me }) => <AccessControlContent me={me} />}
    </PermissionGate>
  );
}
