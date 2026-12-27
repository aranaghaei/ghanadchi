"use client";

import { useState, type FormEvent } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useStepUp } from "@/components/security/StepUpDialog";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Badge } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { AdminUserItem, AdminUserListResponse, MeResponse, PlatformRoleName } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { ALL_PLATFORM_PERMISSIONS, PERMISSION_LABELS, PLATFORM_ROLES, ROLE_PERMISSIONS, roleLabel } from "@/lib/auth/permissions";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

const UUID_LIKE = /^[0-9a-f-]{36}$/i;

export function RolesMatrixTable() {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-xs)", minWidth: "58rem" }}>
        <thead>
          <tr style={{ borderBottom: "2px solid var(--border-strong)" }}>
            <th style={{ padding: "0.7rem 0.6rem", textAlign: "start", minWidth: "13rem" }}>مجوز</th>
            {PLATFORM_ROLES.map((role) => (
              <th key={role} style={{ padding: "0.7rem 0.5rem", textAlign: "center", minWidth: "5.6rem" }}>
                {roleLabel(role)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ALL_PLATFORM_PERMISSIONS.map((permission) => (
            <tr key={permission} style={{ borderBottom: "1px solid var(--border)" }}>
              <td style={{ padding: "0.65rem 0.6rem" }}>
                <strong style={{ display: "block", fontSize: "var(--text-xs)" }}>{PERMISSION_LABELS[permission]?.label ?? permission}</strong>
                <span dir="ltr" style={{ display: "block", fontFamily: "monospace", fontSize: "0.7rem", color: "var(--foreground-muted)", textAlign: "right" }}>
                  {permission}
                </span>
              </td>
              {PLATFORM_ROLES.map((role) => {
                const granted = ROLE_PERMISSIONS[role].includes(permission);
                return (
                  <td key={role} style={{ padding: "0.65rem 0.5rem", textAlign: "center" }}>
                    {granted ? (
                      <span
                        aria-label={`${roleLabel(role)}: مجاز`}
                        title={`${roleLabel(role)} دارای این مجوز است`}
                        style={{ display: "inline-grid", placeItems: "center", width: "1.5rem", height: "1.5rem", borderRadius: "var(--radius-sm)", background: "var(--brand-soft)", color: "var(--brand-dark)", fontWeight: 900 }}
                      >
                        ✓
                      </span>
                    ) : (
                      <span aria-label={`${roleLabel(role)}: غیرمجاز`} style={{ color: "var(--border-strong)" }}>—</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RolesAdminContent({ me }: { me: MeResponse }) {
  const canManageRoles = me.permissions.includes("admin:roles:manage");
  const { withStepUp, stepUpDialog } = useStepUp();

  const [search, setSearch] = useState("");
  const [results, setResults] = useState<AdminUserItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<AdminUserItem | null>(null);
  const [manualId, setManualId] = useState("");
  const [targetRole, setTargetRole] = useState<PlatformRoleName>("USER");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const searchUsers = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const query = search.trim();
    if (query.length < 1 || query.length > 100) {
      setError("عبارت جست‌وجو باید بین ۱ تا ۱۰۰ نویسه باشد.");
      return;
    }
    setSearching(true);
    try {
      const params = new URLSearchParams({ search: query, limit: "10", page: "1" });
      const result = await apiRequest<AdminUserListResponse>(`/admin/users?${params.toString()}`);
      setResults(result.items);
      if (result.items.length === 0) setNotice("کاربری با این عبارت پیدا نشد.");
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      setError(cause instanceof Error ? cause.message : "جست‌وجوی کاربر ناموفق بود.");
    } finally {
      setSearching(false);
    }
  };

  const effectiveTargetId = manualId.trim() || selected?.id || "";

  const submitRoleChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!UUID_LIKE.test(effectiveTargetId)) {
      setError("شناسه کاربر (UUID) معتبر نیست. کاربر را از نتایج جست‌وجو انتخاب کنید یا شناسه ۳۶ کاراکتری را وارد کنید.");
      return;
    }
    if (effectiveTargetId === me.user.id) {
      setError("تغییر نقش کاربری خودتان مجاز نیست.");
      return;
    }
    const cleanReason = reason.trim();
    if (cleanReason.length < 3 || cleanReason.length > 500) {
      setError("دلیل تغییر نقش باید بین ۳ تا ۵۰۰ نویسه باشد.");
      return;
    }

    setBusy(true);
    try {
      const updated = await withStepUp(() =>
        apiRequest<AdminUserItem>(`/admin/users/${encodeURIComponent(effectiveTargetId)}/role`, {
          method: "PATCH",
          body: JSON.stringify({ platformRole: targetRole, reason: cleanReason }),
        }),
      );
      setNotice(
        `نقش کاربر به «${roleLabel(updated.platformRole)}» تغییر یافت. تمام نشست‌های فعال قبلی او پایان یافت و باید مجدداً وارد شود.`,
      );
      setSelected(null);
      setManualId("");
      setReason("");
      setResults([]);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") return;
      setError(cause instanceof Error ? cause.message : "تغییر نقش ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>ماتریس نقش‌های سیستمی و مجوزهای پلتفرم</h2>
            <p className={styles.panelSubtitle}>
              این ماتریس، بازتاب نمایشی سیاست RBAC سرور است. اعمال واقعی مجوزها در NestJS Guardها انجام می‌شود؛ نقش‌های سازمانی (عضویت در فروشگاه/کسب‌وکار) از نقش سیستمی جدا هستند.
            </p>
          </div>
          <Badge tone="brand">{toPersianDigits(PLATFORM_ROLES.length)} نقش · {toPersianDigits(ALL_PLATFORM_PERMISSIONS.length)} مجوز</Badge>
        </div>
        <RolesMatrixTable />
      </section>

      {canManageRoles ? (
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>تغییر نقش سیستمی کاربر</h2>
              <p className={styles.panelSubtitle}>
                اختصاصی مدیر ارشد. نیازمند تأیید تازه TOTP و دلیل مکتوب است؛ پس از تغییر، همه نشست‌های کاربر هدف باطل می‌شوند.
              </p>
            </div>
            <Badge tone="warning">حساس</Badge>
          </div>

          <div style={{ display: "grid", gap: "var(--space-4)" }}>
            <Alert tone="warning" title="قواعد ایمنی نقش‌ها">
              تغییر نقش خودتان و حذف آخرین حساب مدیر ارشد فعال (در سرور با قفل تراکنشی و بازگشت ۴۰۹ کنترل می‌شود) مجاز نیست. اعطای نقش مدیریتی به کاربر باعث الزام MFA در ورودهای بعدی او می‌شود.
            </Alert>
            {error && <Alert tone="danger">{error}</Alert>}
            {notice && <Alert tone="success">{notice}</Alert>}

            <form onSubmit={searchUsers} style={{ display: "grid", gap: "var(--space-3)" }}>
              <Field label="یافتن کاربر هدف (نام، ایمیل یا شماره همراه)" htmlFor="role-user-search">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
                  <div style={{ flex: "1 1 16rem" }}>
                    <Input
                      id="role-user-search"
                      value={search}
                      maxLength={100}
                      placeholder="مثلاً 0912... یا نام کاربر"
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </div>
                  <Button type="submit" variant="secondary" disabled={searching}>
                    {searching ? "در حال جست‌وجو..." : "جست‌وجوی کاربر"}
                  </Button>
                </div>
              </Field>
            </form>

            {results.length > 0 && (
              <div style={{ display: "grid", gap: "var(--space-2)" }}>
                {results.map((item) => {
                  const isSelected = selected?.id === item.id && !manualId.trim();
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelected(item);
                        setManualId("");
                        setTargetRole((item.platformRole as PlatformRoleName) || "USER");
                      }}
                      style={{
                        textAlign: "start",
                        padding: "var(--space-3)",
                        borderRadius: "var(--radius-md)",
                        border: isSelected ? "2px solid var(--admin-accent)" : "1px solid var(--border)",
                        background: isSelected ? "var(--admin-soft)" : "var(--surface)",
                        cursor: "pointer",
                        font: "inherit",
                      }}
                    >
                      <strong>{item.displayName || item.firstName || item.email || item.phone || item.id}</strong>
                      <span style={{ marginInlineStart: "0.75rem", fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
                        نقش فعلی: {roleLabel(item.platformRole)}
                      </span>
                      <code dir="ltr" style={{ display: "block", fontSize: "0.72rem", marginBlockStart: "0.2rem" }}>{item.id}</code>
                    </button>
                  );
                })}
              </div>
            )}

            <form onSubmit={submitRoleChange} style={{ display: "grid", gap: "var(--space-4)" }} noValidate>
              <div className={styles.formGrid}>
                <Field label="شناسه کاربر هدف (UUID)" htmlFor="role-target-id" required hint={selected ? `انتخاب‌شده: ${selected.displayName || selected.phone || ""}` : "از فهرست بالا انتخاب کنید یا شناسه را وارد کنید"}>
                  <Input
                    id="role-target-id"
                    dir="ltr"
                    value={manualId || selected?.id || ""}
                    onChange={(event) => {
                      setSelected(null);
                      setManualId(event.target.value);
                    }}
                    placeholder="00000000-0000-4000-8000-000000000000"
                  />
                </Field>
                <Field label="نقش سیستمی جدید" htmlFor="role-target-value" required>
                  <Select
                    id="role-target-value"
                    value={targetRole}
                    onChange={(event) => setTargetRole(event.target.value as PlatformRoleName)}
                  >
                    {PLATFORM_ROLES.map((role) => (
                      <option key={role} value={role}>{roleLabel(role)} ({role})</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="دلیل تغییر نقش" htmlFor="role-change-reason" required hint="حداقل ۳ و حداکثر ۵۰۰ نویسه؛ در لاگ تغییرناپذیر ثبت می‌شود">
                <Textarea
                  id="role-change-reason"
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="شرح مجوز صادرکننده یا نیاز سازمانی برای تغییر نقش..."
                />
              </Field>
              <div className={styles.actionRow} style={{ marginBlockStart: 0 }}>
                <Button
                  type="submit"
                  variant="admin"
                  disabled={busy || reason.trim().length < 3 || !effectiveTargetId}
                >
                  {busy ? "در حال تغییر نقش..." : "ثبت تغییر نقش با تأیید TOTP"}
                </Button>
              </div>
            </form>
          </div>
        </section>
      ) : (
        <Alert tone="info">
          تغییر نقش سیستمی کاربران فقط برای حساب‌های دارای مجوز «مدیریت نقش‌های پلتفرم» (مدیر ارشد) امکان‌پذیر است.
        </Alert>
      )}

      {stepUpDialog}
    </div>
  );
}

export function RolesAdminPanel() {
  return (
    <PermissionGate permission="admin:access">
      {({ me }) => <RolesAdminContent me={me} />}
    </PermissionGate>
  );
}
