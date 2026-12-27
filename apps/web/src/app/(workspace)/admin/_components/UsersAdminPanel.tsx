"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useStepUp } from "@/components/security/StepUpDialog";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Badge, EmptyState, ErrorState, LoadingState } from "@/components/ui/Feedback";
import { Modal } from "@/components/ui/Overlay";
import { Alert } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { AdminUserItem, AdminUserListResponse, MeResponse } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { PLATFORM_ROLES, USER_STATUS_LABELS, roleLabel } from "@/lib/auth/permissions";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

const PAGE_SIZE = 20;

type PendingAction =
  | { kind: "status"; target: AdminUserItem; nextStatus: "ACTIVE" | "SUSPENDED" }
  | { kind: "mfa"; target: AdminUserItem };

function displayNameOf(item: AdminUserItem): string {
  return (
    item.displayName ||
    [item.firstName, item.lastName].filter(Boolean).join(" ").trim() ||
    item.email ||
    item.phone ||
    item.id.slice(0, 8)
  );
}

function UsersAdminContent({ me }: { me: MeResponse }) {
  const permissions = me.permissions;
  const canManageUsers = permissions.includes("admin:users:manage");
  const canResetMfa = permissions.includes("admin:mfa:reset");
  const { withStepUp, stepUpDialog } = useStepUp();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminUserListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (appliedSearch) params.set("search", appliedSearch);
      if (statusFilter) params.set("status", statusFilter);
      if (roleFilter) params.set("role", roleFilter);
      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));
      const result = await apiRequest<AdminUserListResponse>(`/admin/users?${params.toString()}`);
      setData(result);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      setError(cause instanceof Error ? cause.message : "بارگذاری فهرست کاربران ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, statusFilter, roleFilter, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-triggered data loading updates request state.
    void loadUsers();
  }, [loadUsers, reloadKey]);

  const submitFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim().slice(0, 100));
    setReloadKey((key) => key + 1);
  };

  const openAction = (action: PendingAction) => {
    setPendingAction(action);
    setReason("");
    setActionError(null);
    setNotice(null);
  };

  const submitAction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pendingAction) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 3 || cleanReason.length > 500) {
      setActionError("دلیل عملیات باید بین ۳ تا ۵۰۰ نویسه باشد.");
      return;
    }

    setActionBusy(true);
    setActionError(null);
    try {
      if (pendingAction.kind === "status") {
        await withStepUp(() =>
          apiRequest<AdminUserItem>(`/admin/users/${encodeURIComponent(pendingAction.target.id)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: pendingAction.nextStatus, reason: cleanReason }),
          }),
        );
        setNotice(
          pendingAction.nextStatus === "SUSPENDED"
            ? "حساب کاربر تعلیق شد، همه نشست‌های فعال او پایان یافت و رویداد در گزارش امنیتی ثبت شد."
            : "حساب کاربر فعال شد و رویداد در گزارش امنیتی ثبت شد.",
        );
      } else {
        await withStepUp(() =>
          apiRequest<{ success: boolean; message: string }>(
            `/admin/users/${encodeURIComponent(pendingAction.target.id)}/mfa/reset`,
            {
              method: "POST",
              body: JSON.stringify({ reason: cleanReason }),
            },
          ),
        );
        setNotice("احراز هویت دومرحله‌ای کاربر بازنشانی شد و نشست‌های فعال او پایان یافتند.");
      }
      setPendingAction(null);
      setReloadKey((key) => key + 1);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") return;
      setActionError(cause instanceof Error ? cause.message : "انجام عملیات ناموفق بود.");
    } finally {
      setActionBusy(false);
    }
  };

  const canActOnUser = (item: AdminUserItem) =>
    item.status !== "DELETED" && (item.platformRole !== "SUPER_ADMIN" || me.platformRole === "SUPER_ADMIN");

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>فهرست زنده حساب‌های کاربری</h2>
          <p className={styles.panelSubtitle}>
            جست‌وجو، فیلتر نقش و وضعیت، تعلیق/فعال‌سازی و بازنشانی MFA با ثبت دلیل و تأیید تازه TOTP.
          </p>
        </div>
        {data && <Badge tone="info">{toPersianDigits(data.total)} حساب</Badge>}
      </div>

      <form onSubmit={submitFilters} className={styles.formGrid} style={{ marginBlockEnd: "var(--space-4)" }}>
        <Field label="جست‌وجو (نام، ایمیل یا شماره همراه)" htmlFor="users-search">
          <Input
            id="users-search"
            value={searchInput}
            maxLength={100}
            placeholder="نام یا شماره موبایل..."
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </Field>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))", gap: "var(--space-3)" }}>
          <Field label="وضعیت" htmlFor="users-status">
            <Select
              id="users-status"
              value={statusFilter}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(event.target.value);
              }}
            >
              <option value="">همه وضعیت‌ها</option>
              <option value="ACTIVE">فعال</option>
              <option value="SUSPENDED">تعلیق‌شده</option>
              <option value="PENDING">در انتظار</option>
              <option value="DELETED">حذف‌شده</option>
            </Select>
          </Field>
          <Field label="نقش سیستمی" htmlFor="users-role">
            <Select
              id="users-role"
              value={roleFilter}
              onChange={(event) => {
                setPage(1);
                setRoleFilter(event.target.value);
              }}
            >
              <option value="">همه نقش‌ها</option>
              {PLATFORM_ROLES.map((role) => (
                <option key={role} value={role}>{roleLabel(role)}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className={styles.actionRow} style={{ marginBlockStart: 0 }}>
          <Button type="submit" variant="admin" disabled={loading}>اعمال جست‌وجو</Button>
          {(searchInput || statusFilter || roleFilter) && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearchInput("");
                setAppliedSearch("");
                setStatusFilter("");
                setRoleFilter("");
                setPage(1);
              }}
            >
              پاک کردن فیلترها
            </Button>
          )}
        </div>
      </form>

      {notice && <Alert tone="success">{notice}</Alert>}
      {actionError && !pendingAction && (
        <div style={{ marginBlock: "var(--space-3)" }}>
          <Alert tone="danger">{actionError}</Alert>
        </div>
      )}

      {loading && <LoadingState label="در حال بارگذاری کاربران..." />}

      {!loading && error && (
        <ErrorState
          title="بارگذاری فهرست کاربران ناموفق بود"
          description={error}
          action={<Button variant="admin" size="sm" onClick={() => setReloadKey((key) => key + 1)}>تلاش مجدد</Button>}
        />
      )}

      {!loading && !error && data && data.items.length === 0 && (
        <EmptyState title="کاربری مطابق فیلترها یافت نشد" description="عبارت جست‌وجو یا فیلتر نقش/وضعیت را تغییر دهید." />
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "54rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border-strong)", textAlign: "start" }}>
                  <th style={{ padding: "0.7rem 0.6rem" }}>کاربر</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>نقش سیستمی</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>وضعیت</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>MFA</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>آخرین ورود</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => {
                  const statusInfo = USER_STATUS_LABELS[item.status] ?? { label: item.status, tone: "neutral" as const };
                  const self = item.id === me.user.id;
                  const privilegedTargetLocked = item.platformRole === "SUPER_ADMIN" && me.platformRole !== "SUPER_ADMIN";
                  const operable = canActOnUser(item);
                  return (
                    <tr key={item.id} style={{ borderBottom: "1px solid var(--border)", verticalAlign: "top" }}>
                      <td style={{ padding: "0.8rem 0.6rem" }}>
                        <strong style={{ display: "block" }}>{displayNameOf(item)}</strong>
                        <span dir="ltr" style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
                          {item.phone || item.email || "—"}
                        </span>
                        {item.suspendedReason && (
                          <span style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--danger)", marginBlockStart: "0.25rem" }}>
                            علت تعلیق: {item.suspendedReason}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "0.8rem 0.6rem" }}>
                        <Badge tone={item.platformRole === "USER" ? "neutral" : item.platformRole === "SUPER_ADMIN" ? "danger" : "brand"}>
                          {roleLabel(item.platformRole)}
                        </Badge>
                      </td>
                      <td style={{ padding: "0.8rem 0.6rem" }}>
                        <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                        {self && <span style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "0.3rem" }}>(حساب شما)</span>}
                      </td>
                      <td style={{ padding: "0.8rem 0.6rem" }}>
                        <Badge tone={item.mfaEnabled ? "success" : "warning"}>{item.mfaEnabled ? "فعال" : "غیرفعال"}</Badge>
                      </td>
                      <td style={{ padding: "0.8rem 0.6rem", fontSize: "var(--text-xs)" }}>
                        {item.lastLoginAt ? formatJalaliDateTime(item.lastLoginAt) : "ورودی ثبت نشده"}
                      </td>
                      <td style={{ padding: "0.8rem 0.6rem" }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                          {canManageUsers && item.status !== "DELETED" && item.status !== "PENDING" && (
                            <Button
                              type="button"
                              size="sm"
                              variant={item.status === "ACTIVE" ? "danger" : "admin"}
                              disabled={
                                (item.status === "ACTIVE" && self) || privilegedTargetLocked
                              }
                              title={
                                item.status === "ACTIVE" && self
                                  ? "تعلیق حساب خودتان مجاز نیست"
                                  : privilegedTargetLocked
                                    ? "فقط مدیر ارشد می‌تواند وضعیت مدیر ارشد دیگر را تغییر دهد"
                                    : undefined
                              }
                              onClick={() =>
                                openAction({
                                  kind: "status",
                                  target: item,
                                  nextStatus: item.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                                })
                              }
                            >
                              {item.status === "ACTIVE" ? "تعلیق" : "فعال‌سازی"}
                            </Button>
                          )}
                          {canResetMfa && operable && (
                            <Button type="button" size="sm" variant="secondary" onClick={() => openAction({ kind: "mfa", target: item })}>
                              بازنشانی MFA
                            </Button>
                          )}
                          {!canManageUsers && !(canResetMfa && operable) && (
                            <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>فقط مشاهده</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-3)", marginBlockStart: "var(--space-4)" }}>
            <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
              صفحه {toPersianDigits(data.page)} از {toPersianDigits(totalPages)}
            </span>
            <div style={{ display: "flex", gap: "var(--space-2)" }}>
              <Button type="button" size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                صفحه قبل
              </Button>
              <Button type="button" size="sm" variant="secondary" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>
                صفحه بعد
              </Button>
            </div>
          </div>
        </>
      )}

      <Modal
        open={pendingAction !== null}
        title={
          pendingAction?.kind === "mfa"
            ? "بازنشانی احراز هویت دومرحله‌ای کاربر"
            : pendingAction?.nextStatus === "SUSPENDED"
              ? "تعلیق حساب کاربری"
              : "فعال‌سازی حساب کاربری"
        }
        onClose={() => {
          if (!actionBusy) setPendingAction(null);
        }}
      >
        {pendingAction && (
          <form onSubmit={submitAction} style={{ display: "grid", gap: "var(--space-4)" }} noValidate>
            <Alert tone={pendingAction.kind === "status" && pendingAction.nextStatus === "SUSPENDED" ? "warning" : "info"}>
              {pendingAction.kind === "mfa"
                ? `با بازنشانی MFA حساب «${displayNameOf(pendingAction.target)}»، کلید TOTP و کدهای بازیابی فعلی باطل شده و همه نشست‌های فعال او پایان می‌یابند. کاربر در ورود بعدی باید دوباره MFA را فعال کند.`
                : pendingAction.nextStatus === "SUSPENDED"
                  ? `با تعلیق حساب «${displayNameOf(pendingAction.target)}»، همه نشست‌های فعال او بلافاصله باطل می‌شوند و تا رفع تعلیق امکان ورود نخواهد داشت.`
                  : `حساب «${displayNameOf(pendingAction.target)}» دوباره به وضعیت فعال بازمی‌گردد و می‌تواند وارد شود.`}
            </Alert>
            {actionError && <Alert tone="danger">{actionError}</Alert>}
            <Field
              label="دلیل عملیات (ثبت اجباری در لاگ امنیتی)"
              htmlFor="admin-action-reason"
              required
              hint={`${toPersianDigits(reason.trim().length)} نویسه — حداقل ۳ نویسه`}
              {...(reason.trim().length > 0 && reason.trim().length < 3 ? { error: "دلیل باید حداقل ۳ نویسه باشد." } : {})}
            >
              <Textarea
                id="admin-action-reason"
                rows={4}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="شرح دقیق دلیل درخواست یا تصمیم مدیریتی..."
              />
            </Field>
            <p style={{ margin: 0, fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
              پس از ثبت، در صورت نیاز به تأیید تازه، پنجره ورود کد اپلیکیشن احراز هویت (TOTP) باز می‌شود.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "var(--space-2)" }}>
              <Button type="button" variant="secondary" disabled={actionBusy} onClick={() => setPendingAction(null)}>
                انصراف
              </Button>
              <Button
                type="submit"
                variant={pendingAction.kind === "status" && pendingAction.nextStatus === "SUSPENDED" ? "danger" : "admin"}
                disabled={actionBusy || reason.trim().length < 3}
              >
                {actionBusy ? "در حال انجام و ثبت..." : "تأیید و ثبت عملیات"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {stepUpDialog}
    </section>
  );
}

export function UsersAdminPanel() {
  return (
    <PermissionGate permission="admin:users:read">
      {({ me }) => <UsersAdminContent me={me} />}
    </PermissionGate>
  );
}
