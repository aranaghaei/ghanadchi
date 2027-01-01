"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type PayoutRow = {
  id: string; amountRials: string; status: string; note: string | null; adminNote: string | null; payoutReference: string | null;
  createdAt: string; updatedAt: string;
  store: { id: string; name: string; organization: { name: string } };
  requestedBy: { displayName: string | null; firstName: string | null; lastName: string | null; phone: string | null } | null;
};
const LABELS: Record<string, string> = { PENDING: "در انتظار بررسی", APPROVED: "تأییدشده", REJECTED: "ردشده", PAID: "پرداخت‌شده" };
function toman(v: string) { try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export function PayoutRequestsPanel() {
  const [items, setItems] = useState<PayoutRow[]>([]);
  const [summary, setSummary] = useState<Array<{ status: string; count: number; amountRials: string }>>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; status: "APPROVED" | "REJECTED" | "PAID"; label: string } | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [payoutReference, setPayoutReference] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      const result = await apiRequest<{ items: PayoutRow[]; summary: Array<{ status: string; count: number; amountRials: string }> }>(`/admin/finance/payout-requests?${params.toString()}`);
      setItems(result.items ?? []);
      setSummary(result.summary ?? []);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت درخواست‌های تسویه ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function submit() {
    if (!target) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/finance/payout-requests/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: target.status, adminNote: adminNote.trim() || undefined, payoutReference: payoutReference.trim() || undefined }),
      });
      setNotice(`وضعیت درخواست تسویه به «${LABELS[target.status]}» تغییر کرد.`);
      setTarget(null);
      setAdminNote("");
      setPayoutReference("");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "به‌روزرسانی درخواست تسویه ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.panel} style={{ marginTop: "var(--space-5)" }}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>درخواست‌های تسویه فروشندگان</h2>
          <p className={styles.panelSubtitle}>تأیید، رد یا ثبت پرداخت درخواست‌های تسویه ثبت‌شده توسط فروشندگان.</p>
        </div>
        <Select aria-label="فیلتر وضعیت" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {summary.length > 0 && (
        <div className={styles.actionRow}>
          {summary.map((row) => <span key={row.status} className={styles.listMeta}>{LABELS[row.status] ?? row.status}: {toPersianDigits(row.count)} مورد — {toman(row.amountRials)}</span>)}
        </div>
      )}
      {loading && <LoadingState label="در حال دریافت درخواست‌ها..." />}
      {!loading && items.length === 0 && <p className={styles.panelSubtitle}>درخواست تسویه‌ای وجود ندارد.</p>}
      {!loading && items.map((row) => (
        <div key={row.id} className={styles.listItem}>
          <div className={styles.listHead}>
            <strong className={styles.listTitle}>{row.store.organization.name} — {row.store.name}</strong>
            <StatusBadge status={row.status.toLowerCase()} label={LABELS[row.status] ?? row.status} />
          </div>
          <span className={styles.listMeta}>
            مبلغ: {toman(row.amountRials)} • ثبت: {formatJalaliDateTime(row.createdAt)} • درخواست‌دهنده: {row.requestedBy?.displayName || [row.requestedBy?.firstName, row.requestedBy?.lastName].filter(Boolean).join(" ") || row.requestedBy?.phone || "—"}
          </span>
          {row.note && <span className={styles.listMeta}>یادداشت فروشنده: {row.note}</span>}
          {row.adminNote && <span className={styles.listMeta}>یادداشت مدیر: {row.adminNote}</span>}
          {row.payoutReference && <span className={styles.listMeta}>کد پیگیری پرداخت: {row.payoutReference}</span>}
          <div className={styles.actionRow}>
            {row.status === "PENDING" && <Button size="sm" onClick={() => { setTarget({ id: row.id, status: "APPROVED", label: "تأیید" }); setAdminNote(""); setPayoutReference(""); }}>تأیید درخواست</Button>}
            {row.status === "APPROVED" && <Button size="sm" onClick={() => { setTarget({ id: row.id, status: "PAID", label: "ثبت پرداخت" }); setAdminNote(""); setPayoutReference(""); }}>ثبت پرداخت</Button>}
            {["PENDING", "APPROVED"].includes(row.status) && <Button size="sm" variant="secondary" onClick={() => { setTarget({ id: row.id, status: "REJECTED", label: "رد" }); setAdminNote(""); setPayoutReference(""); }}>رد درخواست</Button>}
          </div>
        </div>
      ))}
      {target && (
        <div className={styles.listItem}>
          <h3 className={styles.panelTitle}>{target.label} درخواست تسویه</h3>
          <Field label="یادداشت مدیر" htmlFor="payout-admin-note" hint="برای رد درخواست الزامی است">
            <Textarea id="payout-admin-note" rows={2} value={adminNote} onChange={(event) => setAdminNote(event.target.value)} />
          </Field>
          {target.status === "PAID" && (
            <Field label="کد پیگیری پرداخت (الزامی)" htmlFor="payout-reference">
              <Input id="payout-reference" dir="ltr" value={payoutReference} onChange={(event) => setPayoutReference(event.target.value)} />
            </Field>
          )}
          <div className={styles.actionRow}>
            <Button size="sm" onClick={() => void submit()} disabled={busy}>{busy ? "در حال ذخیره..." : "تأیید"}</Button>
            <Button size="sm" variant="secondary" onClick={() => setTarget(null)} disabled={busy}>انصراف</Button>
          </div>
        </div>
      )}
    </div>
  );
}
