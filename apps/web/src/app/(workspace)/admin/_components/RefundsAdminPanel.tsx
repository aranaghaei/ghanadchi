"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useStepUp } from "@/components/security/StepUpDialog";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Badge, EmptyState, ErrorState, LoadingState } from "@/components/ui/Feedback";
import { Modal } from "@/components/ui/Overlay";
import { Alert } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { MeResponse } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { formatJalaliDateTime, toPersianDigits, formatToman } from "@/lib/format/persian";
import { toAsciiDigits } from "@/lib/validation/iranian";
import styles from "@/components/workspace/workspace.module.css";
import Link from "next/link";

interface RefundItem {
  id: string;
  attemptId: string;
  amountRials: string;
  currency: string;
  status: string;
  reason: string;
  requestedByUserId: string;
  decidedByUserId: string | null;
  decisionReason: string | null;
  requestedAt: string;
  decidedAt: string | null;
  completedAt: string | null;
}

const REFUND_STATUSES: Record<string, { label: string; tone: "neutral" | "warning" | "success" | "danger" | "info" }> = {
  REQUESTED: { label: "درخواست اولیه (در انتظار بررسی)", tone: "warning" },
  APPROVED: { label: "تأییدشده", tone: "success" },
  REJECTED: { label: "ردشده", tone: "danger" },
  PROCESSING: { label: "در حال اجرا", tone: "info" },
  SUCCEEDED: { label: "بازگشت موفق", tone: "success" },
  FAILED: { label: "ناموفق در اجرا", tone: "danger" },
  MANUAL_REVIEW: { label: "نیازمند رسیدگی دستی", tone: "warning" },
};

function formatRialsToman(amountRials: string): string {
  if (!/^\d+$/.test(amountRials)) return `${amountRials} ریال`;
  try {
    return formatToman(Number(BigInt(amountRials) / 10n));
  } catch {
    return `${amountRials} ریال`;
  }
}

function mapRefundError(message: string): string {
  if (message.includes("requester cannot review")) return "تفکیک وظایف: ثبت‌کننده درخواست بازگشت وجه نمی‌تواند آن را تأیید یا رد کند.";
  if (message.includes("already been reviewed") || message.includes("concurrently reviewed")) return "این درخواست قبلاً بررسی و تصمیم‌گیری شده است.";
  if (message.includes("10–1000")) return "متن دلیل باید بین ۱۰ تا ۱۰۰۰ نویسه باشد.";
  if (message.includes("Payment attempt not found")) return "شناسه تلاش پرداخت (attemptId) یافت نشد.";
  if (message.includes("Only a verified successful payment")) return "فقط پرداخت‌های تأییدشده و موفق قابل درخواست بازگشت وجه هستند.";
  if (message.includes("exceeds the remaining")) return "مبلغ درخواستی از مانده قابل بازگشت این پرداخت بیشتر است.";
  if (message.includes("Idempotency key") || message.includes("Duplicate refund")) return "کلید یکتایی (Idempotency Key) قبلاً برای درخواست دیگری استفاده شده است.";
  return message;
}

type DecisionAction = { kind: "approve" | "reject"; target: RefundItem };

function RefundsAdminContent({ me }: { me: MeResponse }) {
  const permissions = me.permissions;
  const canRequest = permissions.includes("finance:refund:request");
  const canApprove = permissions.includes("finance:refund:approve");
  const { withStepUp, stepUpDialog } = useStepUp();

  const [statusFilter, setStatusFilter] = useState("");
  const [items, setItems] = useState<RefundItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [decision, setDecision] = useState<DecisionAction | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [attemptId, setAttemptId] = useState("");
  const [amountRials, setAmountRials] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadRefunds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const result = await apiRequest<RefundItem[]>(`/admin/payments/refunds${query}`);
      setItems(result);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      setError(cause instanceof Error ? cause.message : "بارگذاری درخواست‌های بازگشت وجه ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-triggered data loading updates request state.
    void loadRefunds();
  }, [loadRefunds]);

  const submitDecision = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!decision) return;
    setDecisionError(null);
    const cleanReason = decisionReason.trim();
    if (cleanReason.length < 10 || cleanReason.length > 1000) {
      setDecisionError("دلیل تصمیم باید بین ۱۰ تا ۱۰۰۰ نویسه باشد.");
      return;
    }
    setDecisionBusy(true);
    try {
      const endpoint = decision.kind === "approve" ? "approve" : "reject";
      await withStepUp(() =>
        apiRequest(`/admin/payments/refunds/${encodeURIComponent(decision.target.id)}/${endpoint}`, {
          method: "POST",
          body: JSON.stringify({ reason: cleanReason }),
        }),
      );
      setDecision(null);
      setDecisionReason("");
      setNotice(decision.kind === "approve" ? "درخواست بازگشت وجه تأیید شد و تصمیم در سوابق حسابرسی ثبت گردید." : "درخواست بازگشت وجه رد شد.");
      await loadRefunds();
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") return;
      setDecisionError(mapRefundError(cause instanceof Error ? cause.message : "ثبت تصمیم ناموفق بود."));
    } finally {
      setDecisionBusy(false);
    }
  };

  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError(null);
    const cleanAttemptId = attemptId.trim();
    const cleanAmount = toAsciiDigits(amountRials).replace(/[\s,٬]/g, "");
    const cleanReason = requestReason.trim();

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanAttemptId)) {
      setCreateError("شناسه تلاش پرداخت (Attempt ID) باید یک UUID معتبر باشد.");
      return;
    }
    if (!/^[1-9][0-9]{0,14}$/.test(cleanAmount)) {
      setCreateError("مبلغ به ریال باید عدد صحیح مثبت (بدون جداکننده) باشد.");
      return;
    }
    if (cleanReason.length < 10 || cleanReason.length > 1000) {
      setCreateError("دلیل درخواست بازگشت وجه باید بین ۱۰ تا ۱۰۰۰ نویسه باشد.");
      return;
    }

    setCreateBusy(true);
    try {
      const idempotencyKey = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `refund-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      await withStepUp(() =>
        apiRequest(`/admin/payments/attempts/${encodeURIComponent(cleanAttemptId)}/refunds`, {
          method: "POST",
          body: JSON.stringify({ amountRials: cleanAmount, reason: cleanReason, idempotencyKey }),
        }),
      );
      setCreateOpen(false);
      setAttemptId("");
      setAmountRials("");
      setRequestReason("");
      setNotice("درخواست بازگشت وجه ثبت شد. توجه: شما به عنوان ثبت‌کننده، مجاز به تأیید یا رد این درخواست نیستید (تفکیک وظایف).");
      await loadRefunds();
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") return;
      setCreateError(mapRefundError(cause instanceof Error ? cause.message : "ثبت درخواست ناموفق بود."));
    } finally {
      setCreateBusy(false);
    }
  };

  return (
    <div className={styles.stack}>
      <Alert tone="info" title="تفکیک وظایف و تأیید دومرحله‌ای در عملیات مالی">
        ثبت درخواست بازگشت وجه و تصمیم‌گیری (تأیید/رد) هر دو نیازمند کد تازه اپلیکیشن احراز هویت (TOTP) هستند. شخصی که درخواست را ثبت کرده هرگز نمی‌تواند همان درخواست را تأیید یا رد کند.
      </Alert>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>درخواست‌های بازگشت وجه</h2>
            <p className={styles.panelSubtitle}>حداکثر ۱۰۰ درخواست اخیر، مرتب‌شده بر اساس جدیدترین زمان درخواست.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
            {canRequest && (
              <Button type="button" variant="admin" size="sm" onClick={() => { setCreateOpen(true); setCreateError(null); }}>
                ثبت درخواست بازگشت وجه
              </Button>
            )}
            <Button type="button" variant="secondary" size="sm" onClick={() => void loadRefunds()} disabled={loading}>
              به‌روزرسانی
            </Button>
          </div>
        </div>

        <div style={{ maxWidth: "24rem", marginBlockEnd: "var(--space-4)" }}>
          <Field label="فیلتر بر اساس وضعیت" htmlFor="refund-status-filter">
            <Select id="refund-status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">همه وضعیت‌ها</option>
              {Object.entries(REFUND_STATUSES).map(([value, info]) => (
                <option key={value} value={value}>{info.label}</option>
              ))}
            </Select>
          </Field>
        </div>

        {notice && <div style={{ marginBlockEnd: "var(--space-3)" }}><Alert tone="success">{notice}</Alert></div>}
        {loading && <LoadingState label="در حال دریافت درخواست‌های بازگشت وجه..." />}
        {!loading && error && (
          <ErrorState
            title="بارگذاری ناموفق بود"
            description={error}
            action={<Button variant="admin" size="sm" onClick={() => void loadRefunds()}>تلاش مجدد</Button>}
          />
        )}
        {!loading && !error && items && items.length === 0 && (
          <EmptyState title="درخواست بازگشت وجهی در این وضعیت وجود ندارد" description="فیلتر وضعیت را تغییر دهید یا درخواست جدیدی ثبت کنید." />
        )}

        {!loading && !error && items && items.length > 0 && (
          <div style={{ display: "grid", gap: "var(--space-3)" }}>
            {items.map((item) => {
              const statusInfo = REFUND_STATUSES[item.status] ?? { label: item.status, tone: "neutral" as const };
              const ownRequest = item.requestedByUserId === me.user.id;
              return (
                <article key={item.id} style={{ padding: "var(--space-4)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", background: "var(--surface-muted)" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "var(--space-3)" }}>
                    <div>
                      <strong style={{ fontSize: "var(--text-lg)" }}>{formatRialsToman(item.amountRials)}</strong>
                      <span dir="ltr" style={{ marginInlineStart: "0.6rem", fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
                        ({item.amountRials} {item.currency || "IRR"})
                      </span>
                    </div>
                    <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                  </div>
                  <p style={{ marginBlock: "0.5rem", fontSize: "var(--text-sm)" }}><strong>دلیل درخواست:</strong> {item.reason}</p>
                  {item.decisionReason && (
                    <p style={{ marginBlock: "0.5rem", fontSize: "var(--text-sm)" }}><strong>دلیل تصمیم:</strong> {item.decisionReason}</p>
                  )}
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", display: "grid", gap: "0.25rem" }}>
                    <span>زمان درخواست: {formatJalaliDateTime(item.requestedAt)}</span>
                    {item.decidedAt && <span>زمان تصمیم: {formatJalaliDateTime(item.decidedAt)}</span>}
                    <code dir="ltr" style={{ overflowWrap: "anywhere" }}>refundId: {item.id}</code>
                    <code dir="ltr" style={{ overflowWrap: "anywhere" }}>attemptId: {item.attemptId}</code>
                  </div>
                  {canApprove && item.status === "REQUESTED" && (
                    <div style={{ marginBlockStart: "var(--space-3)" }}>
                      {ownRequest ? (
                        <Alert tone="warning">
                          این درخواست را خودتان ثبت کرده‌اید؛ بر اساس قاعده تفکیک وظایف (Separation of Duties) نمی‌توانید آن را تأیید یا رد کنید.
                        </Alert>
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
                          <Button type="button" size="sm" variant="admin" onClick={() => { setDecision({ kind: "approve", target: item }); setDecisionReason(""); setDecisionError(null); }}>
                            تأیید درخواست
                          </Button>
                          <Button type="button" size="sm" variant="danger" onClick={() => { setDecision({ kind: "reject", target: item }); setDecisionReason(""); setDecisionError(null); }}>
                            رد درخواست
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                  {!canApprove && item.status === "REQUESTED" && (
                    <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockEnd: 0 }}>
                      برای تأیید یا رد این درخواست نیاز به مجوز «تأیید بازگشت وجه» (<code dir="ltr">finance:refund:approve</code>) است.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>وضعیت اجرای بازگشت وجه در درگاه</h2>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--foreground-muted)", lineHeight: 1.9, marginBlockEnd: 0 }}>
          پس از تأیید درخواست، یک وظیفه اجرای بازگشت ثبت می‌شود، اما تا زمان تأیید رسمی پشتیبانی API بازگشت وجه توسط ZarinPal برای مرچنت فعلی در وضعیت مسدود (<code dir="ltr">BLOCKED_PROVIDER_UNCONFIRMED</code>) باقی می‌ماند و هیچ مبلغی به‌صورت خودکار جابه‌جا نمی‌شود.
        </p>
      </section>

      <Modal
        open={decision !== null}
        title={decision?.kind === "approve" ? "تأیید درخواست بازگشت وجه" : "رد درخواست بازگشت وجه"}
        onClose={() => { if (!decisionBusy) setDecision(null); }}
      >
        {decision && (
          <form onSubmit={submitDecision} style={{ display: "grid", gap: "var(--space-4)" }} noValidate>
            {decisionError && <Alert tone="danger">{decisionError}</Alert>}
            <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
              مبلغ <strong>{formatRialsToman(decision.target.amountRials)}</strong> — این تصمیم نهایی است و قابل ویرایش نیست.
            </p>
            <Field label="دلیل تصمیم (۱۰ تا ۱۰۰۰ نویسه)" htmlFor="refund-decision-reason" required hint={`${toPersianDigits(decisionReason.trim().length)} نویسه`}>
              <Textarea id="refund-decision-reason" rows={4} maxLength={1000} value={decisionReason} onChange={(e) => setDecisionReason(e.target.value)} />
            </Field>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--space-2)" }}>
              <Button type="button" variant="secondary" disabled={decisionBusy} onClick={() => setDecision(null)}>انصراف</Button>
              <Button
                type="submit"
                variant={decision.kind === "approve" ? "admin" : "danger"}
                disabled={decisionBusy || decisionReason.trim().length < 10}
              >
                {decisionBusy ? "در حال ثبت..." : decision.kind === "approve" ? "ثبت تأیید با TOTP" : "ثبت رد با TOTP"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={createOpen} title="ثبت درخواست بازگشت وجه جدید" onClose={() => { if (!createBusy) setCreateOpen(false); }}>
        <form onSubmit={submitCreate} style={{ display: "grid", gap: "var(--space-4)" }} noValidate>
          {createError && <Alert tone="danger">{createError}</Alert>}
          <Field label="شناسه تلاش پرداخت موفق (Attempt ID)" htmlFor="refund-attempt-id" required>
            <Input id="refund-attempt-id" dir="ltr" value={attemptId} onChange={(e) => setAttemptId(e.target.value)} placeholder="UUID پرداخت" />
          </Field>
          <Field label="مبلغ به ریال" htmlFor="refund-amount" required hint={amountRials ? `معادل حدود ${formatRialsToman(toAsciiDigits(amountRials).replace(/\D/g, "") || "0")}` : "عدد صحیح به ریال"}>
            <Input id="refund-amount" inputMode="numeric" dir="ltr" value={amountRials} onChange={(e) => setAmountRials(e.target.value)} placeholder="مثلاً 500000" />
          </Field>
          <Field label="دلیل درخواست (۱۰ تا ۱۰۰۰ نویسه)" htmlFor="refund-reason" required>
            <Textarea id="refund-reason" rows={3} maxLength={1000} value={requestReason} onChange={(e) => setRequestReason(e.target.value)} />
          </Field>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--space-2)" }}>
            <Button type="button" variant="secondary" disabled={createBusy} onClick={() => setCreateOpen(false)}>انصراف</Button>
            <Button type="submit" variant="admin" disabled={createBusy}>{createBusy ? "در حال ثبت..." : "ثبت درخواست با TOTP"}</Button>
          </div>
        </form>
      </Modal>

      <div>
        <Link href="/admin/access-control" className={buttonClasses("ghost", "sm")}>مشاهده مجوزهای فعلی من</Link>
      </div>

      {stepUpDialog}
    </div>
  );
}

export function RefundsAdminPanel() {
  return (
    <PermissionGate permission="finance:read">
      {({ me }) => <RefundsAdminContent me={me} />}
    </PermissionGate>
  );
}
