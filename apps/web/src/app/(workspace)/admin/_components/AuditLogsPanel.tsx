"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Form";
import { Badge, EmptyState, ErrorState, LoadingState } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { apiRequest } from "@/lib/api/client";
import type { AdminAuditListResponse } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

const PAGE_SIZE = 25;
const EVENT_TYPE_PATTERN = /^[A-Z0-9_]{2,80}$/;
const ID_PATTERN = /^[0-9a-f-]{36}$/i;

const KNOWN_EVENT_TYPES = [
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGOUT",
  "LOGOUT_ALL",
  "OTP_REQUESTED",
  "OTP_VERIFIED",
  "USER_REGISTERED",
  "PASSWORD_CHANGED",
  "PASSWORD_RESET_REQUESTED",
  "PASSWORD_RESET_COMPLETED",
  "MFA_ENROLLMENT_STARTED",
  "MFA_ENROLLMENT_VERIFIED",
  "MFA_CHALLENGE_VERIFIED",
  "MFA_CHALLENGE_FAILED",
  "MFA_REPLAY_REJECTED",
  "MFA_RECOVERY_CODE_USED",
  "MFA_STEP_UP_VERIFIED",
  "MFA_DISABLED",
  "ADMIN_MFA_RESET",
  "ADMIN_USER_SUSPENDED",
  "ADMIN_USER_ACTIVATED",
  "ADMIN_ROLE_CHANGED",
  "SESSION_REVOKED",
  "REFUND_REQUESTED",
  "REFUND_APPROVED",
  "REFUND_REJECTED",
];

interface AppliedFilters {
  eventType: string;
  outcome: string;
  actorUserId: string;
  subjectUserId: string;
}

function AuditLogsContent() {
  const [eventType, setEventType] = useState("");
  const [outcome, setOutcome] = useState("");
  const [actorUserId, setActorUserId] = useState("");
  const [subjectUserId, setSubjectUserId] = useState("");
  const [applied, setApplied] = useState<AppliedFilters>({ eventType: "", outcome: "", actorUserId: "", subjectUserId: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminAuditListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (applied.eventType) params.set("eventType", applied.eventType);
      if (applied.outcome) params.set("outcome", applied.outcome);
      if (applied.actorUserId) params.set("actorUserId", applied.actorUserId);
      if (applied.subjectUserId) params.set("subjectUserId", applied.subjectUserId);
      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));
      const result = await apiRequest<AdminAuditListResponse>(`/admin/audit-events?${params.toString()}`);
      setData(result);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      setError(cause instanceof Error ? cause.message : "بارگذاری گزارش فعالیت‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-triggered data loading updates request state.
    void loadAudit();
  }, [loadAudit]);

  const submitFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilterError(null);
    const cleanEventType = eventType.trim().toUpperCase();
    const cleanActor = actorUserId.trim();
    const cleanSubject = subjectUserId.trim();

    if (cleanEventType && !EVENT_TYPE_PATTERN.test(cleanEventType)) {
      setFilterError("نوع رویداد باید ۲ تا ۸۰ نویسه شامل حروف بزرگ انگلیسی (A-Z)، رقم و زیرخط باشد (مثلاً LOGIN_FAILED).");
      return;
    }
    if (cleanActor && !ID_PATTERN.test(cleanActor)) {
      setFilterError("شناسه «انجام‌دهنده» باید ۳۶ کاراکتری (UUID) باشد.");
      return;
    }
    if (cleanSubject && !ID_PATTERN.test(cleanSubject)) {
      setFilterError("شناسه «کاربر هدف» باید ۳۶ کاراکتری (UUID) باشد.");
      return;
    }

    setPage(1);
    setApplied({
      eventType: cleanEventType,
      outcome,
      actorUserId: cleanActor,
      subjectUserId: cleanSubject,
    });
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>رویدادهای امنیتی ثبت‌شده در سرور</h2>
          <p className={styles.panelSubtitle}>
            این جدول تغییرناپذیر در سطح پایگاه‌داده محافظت می‌شود (محدودیت UPDATE/DELETE/TRUNCATE با تریگر). فیلدهای حساس مانند رمزها و توکن‌ها پیش از ذخیره حذف می‌شوند.
          </p>
        </div>
        {data && <Badge tone="info">{toPersianDigits(data.total)} رویداد</Badge>}
      </div>

      <form onSubmit={submitFilters} style={{ display: "grid", gap: "var(--space-4)", marginBlockEnd: "var(--space-4)" }}>
        {filterError && <Alert tone="warning">{filterError}</Alert>}
        <div style={{ display: "grid", gap: "var(--space-4)", gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))" }}>
          <Field label="نوع رویداد" htmlFor="audit-event-type" hint="حروف بزرگ انگلیسی؛ خالی = همه">
            <Input
              id="audit-event-type"
              dir="ltr"
              list="audit-event-options"
              value={eventType}
              maxLength={80}
              placeholder="LOGIN_FAILED"
              onChange={(e) => setEventType(e.target.value.toUpperCase())}
            />
            <datalist id="audit-event-options">
              {KNOWN_EVENT_TYPES.map((item) => <option key={item} value={item} />)}
            </datalist>
          </Field>
          <Field label="نتیجه" htmlFor="audit-outcome">
            <Select id="audit-outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              <option value="">همه نتایج</option>
              <option value="SUCCESS">موفق (SUCCESS)</option>
              <option value="FAILURE">ناموفق (FAILURE)</option>
            </Select>
          </Field>
          <Field label="شناسه انجام‌دهنده (UUID)" htmlFor="audit-actor">
            <Input
              id="audit-actor"
              dir="ltr"
              value={actorUserId}
              maxLength={36}
              placeholder="actorUserId"
              onChange={(e) => setActorUserId(e.target.value)}
            />
          </Field>
          <Field label="شناسه کاربر هدف (UUID)" htmlFor="audit-subject">
            <Input
              id="audit-subject"
              dir="ltr"
              value={subjectUserId}
              maxLength={36}
              placeholder="subjectUserId"
              onChange={(e) => setSubjectUserId(e.target.value)}
            />
          </Field>
        </div>
        <div className={styles.actionRow} style={{ marginBlockStart: 0 }}>
          <Button type="submit" variant="admin" disabled={loading}>اعمال فیلتر</Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setEventType("");
              setOutcome("");
              setActorUserId("");
              setSubjectUserId("");
              setFilterError(null);
              setPage(1);
              setApplied({ eventType: "", outcome: "", actorUserId: "", subjectUserId: "" });
            }}
          >
            پاک کردن همه فیلترها
          </Button>
        </div>
      </form>

      {loading && <LoadingState label="در حال دریافت رویدادهای امنیتی..." />}

      {!loading && error && (
        <ErrorState
          title="دریافت گزارش فعالیت‌ها ناموفق بود"
          description={error}
          action={<Button variant="admin" size="sm" onClick={() => void loadAudit()}>تلاش مجدد</Button>}
        />
      )}

      {!loading && !error && data && data.items.length === 0 && (
        <EmptyState title="رویدادی با این فیلترها ثبت نشده است" description="فیلترها را تغییر دهید یا صفحه قبل را بررسی کنید." />
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-xs)", minWidth: "62rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border-strong)", textAlign: "start" }}>
                  <th style={{ padding: "0.7rem 0.6rem" }}>زمان (شمسی)</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>رویداد</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>نتیجه</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>انجام‌دهنده</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>کاربر هدف</th>
                  <th style={{ padding: "0.7rem 0.6rem" }}>جزئیات متادیتا</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid var(--border)", verticalAlign: "top" }}>
                    <td style={{ padding: "0.75rem 0.6rem", whiteSpace: "nowrap" }}>{formatJalaliDateTime(item.occurredAt)}</td>
                    <td style={{ padding: "0.75rem 0.6rem" }}>
                      <code dir="ltr" style={{ fontWeight: 800, fontSize: "var(--text-xs)" }}>{item.eventType}</code>
                      {item.requestId && (
                        <span dir="ltr" style={{ display: "block", fontSize: "0.68rem", color: "var(--foreground-muted)", marginBlockStart: "0.2rem" }}>
                          req: {item.requestId}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "0.75rem 0.6rem" }}>
                      <Badge tone={item.outcome === "SUCCESS" ? "success" : item.outcome === "FAILURE" ? "danger" : "neutral"}>
                        {item.outcome === "SUCCESS" ? "موفق" : item.outcome === "FAILURE" ? "ناموفق" : item.outcome}
                      </Badge>
                    </td>
                    <td style={{ padding: "0.75rem 0.6rem" }}>
                      <code dir="ltr" style={{ display: "block", maxWidth: "11rem", overflowWrap: "anywhere", fontSize: "0.72rem" }}>
                        {item.actorUserId || "سامانه / مهمان"}
                      </code>
                    </td>
                    <td style={{ padding: "0.75rem 0.6rem" }}>
                      <code dir="ltr" style={{ display: "block", maxWidth: "11rem", overflowWrap: "anywhere", fontSize: "0.72rem" }}>
                        {item.subjectUserId || "—"}
                      </code>
                    </td>
                    <td style={{ padding: "0.75rem 0.6rem" }}>
                      {item.metadata && Object.keys(item.metadata).length > 0 ? (
                        <details>
                          <summary style={{ cursor: "pointer", color: "var(--admin-accent)", fontWeight: 700 }}>
                            مشاهده ({toPersianDigits(Object.keys(item.metadata).length)} فیلد)
                          </summary>
                          <pre
                            dir="ltr"
                            style={{
                              marginTop: "0.5rem",
                              padding: "0.6rem",
                              background: "var(--surface-muted)",
                              border: "1px solid var(--border)",
                              borderRadius: "var(--radius-sm)",
                              fontSize: "0.7rem",
                              maxWidth: "22rem",
                              overflowX: "auto",
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-all",
                            }}
                          >
                            {JSON.stringify(item.metadata, null, 2)}
                          </pre>
                        </details>
                      ) : (
                        <span style={{ color: "var(--foreground-muted)" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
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
    </section>
  );
}

export function AuditLogsPanel() {
  return (
    <PermissionGate permission="admin:audit:read">
      {() => <AuditLogsContent />}
    </PermissionGate>
  );
}
