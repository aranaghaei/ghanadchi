"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useStepUp } from "@/components/security/StepUpDialog";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Badge, EmptyState, ErrorState, LoadingState } from "@/components/ui/Feedback";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { MeResponse } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import { toAsciiDigits } from "@/lib/validation/iranian";
import styles from "@/components/workspace/workspace.module.css";
import { PayoutRequestsPanel } from "./_components/PayoutRequestsPanel";

interface Settlement {
  id: string;
  sellerOrderId: string;
  orderNumber: string;
  sellerOrderNumber: string;
  storeName: string;
  currency: string;
  grossAmountRials: string;
  commissionBps: number;
  commissionRials: string;
  netAmountRials: string;
  status: "READY" | "PAID" | "REVIEW" | string;
  payoutReference: string | null;
  payoutNote: string | null;
  createdAt: string;
  paidAt: string | null;
}
interface SettlementReport {
  currency: string;
  rows: Settlement[];
  totals: Array<{ status: string; count: string; grossAmountRials: string; commissionRials: string; netAmountRials: string }>;
}

const STATUS: Record<string, { label: string; tone: "neutral" | "warning" | "success" | "danger" | "info" }> = {
  READY: { label: "آماده پرداخت", tone: "warning" },
  PAID: { label: "پرداخت‌شده", tone: "success" },
  REVIEW: { label: "نیازمند بررسی", tone: "danger" },
};

function toman(rials: string) {
  try { return formatToman(Number(BigInt(rials) / 10n)); } catch { return `${rials} ریال`; }
}

function SettlementContent({ me }: { me: MeResponse }) {
  const { withStepUp, stepUpDialog } = useStepUp();
  const canReconcile = me.permissions.includes("finance:reconcile");
  const [filter, setFilter] = useState("");
  const [report, setReport] = useState<SettlementReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<Settlement | null>(null);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const query = filter ? `?status=${encodeURIComponent(filter)}&limit=100` : "?limit=100";
      setReport(await apiRequest<SettlementReport>(`/admin/finance/seller-settlements${query}`));
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      setError(cause instanceof Error ? cause.message : "دریافت دفترکل تسویه ناموفق بود.");
    } finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { // eslint-disable-next-line react-hooks/set-state-in-effect -- mount/status change initiates data fetch.
    void load();
  }, [load]);

  const generate = async () => {
    setBusy(true); setActionError(null); setNotice(null);
    try {
      const result = await withStepUp(() => apiRequest<{ createdCount: number; commissionBps: number }>("/admin/finance/seller-settlements/generate-ready", { method: "POST" }));
      setNotice(`${toPersianDigits(result.createdCount)} تسویه جدید ایجاد شد. نرخ کارمزد ثبت‌شده: ${toPersianDigits(result.commissionBps / 100)}٪.`);
      await load();
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") return;
      setActionError(cause instanceof Error ? cause.message : "ایجاد تسویه‌ها ناموفق بود.");
    } finally { setBusy(false); }
  };

  const markPaid = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!target) return;
    const cleanReference = reference.trim(); const cleanNote = note.trim();
    if (cleanReference.length < 4 || cleanReference.length > 160) { setActionError("شناسه انتقال باید بین ۴ تا ۱۶۰ نویسه باشد."); return; }
    if (cleanNote.length < 10 || cleanNote.length > 1000) { setActionError("یادداشت ثبت پرداخت باید بین ۱۰ تا ۱۰۰۰ نویسه باشد."); return; }
    setBusy(true); setActionError(null); setNotice(null);
    try {
      await withStepUp(() => apiRequest(`/admin/finance/seller-settlements/${encodeURIComponent(target.id)}/mark-paid`, { method: "POST", body: JSON.stringify({ payoutReference: cleanReference, note: cleanNote }) }));
      setNotice("پرداخت خارجی در دفترکل ثبت شد. این عملیات انتقال بانکی را انجام نمی‌دهد.");
      setTarget(null); setReference(""); setNote(""); await load();
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause, "/admin/login")) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") return;
      setActionError(cause instanceof Error ? cause.message : "ثبت وضعیت پرداخت ناموفق بود.");
    } finally { setBusy(false); }
  };

  const totals = report?.totals ?? [];
  const totalFor = (status: string) => totals.find((item) => item.status === status);
  return <div className={styles.stack}>
    <PageTitle eyebrow="مدیریت پلتفرم · مالی" title="دفترکل تسویه فروشندگان" description="نمایش دفترکل واقعی و ثبت وضعیت پرداخت خارجی با تأیید اضافی امنیتی." />
    <Alert tone="warning" title="ثبت پرداخت، انتقال بانکی نیست">این پنل فقط تسویه‌های ثبت‌شده را مدیریت می‌کند. ایجاد ردیف تسویه نیازمند تنظیم PLATFORM_COMMISSION_BPS است؛ ثبت PAID نیز پس از انجام انتقال خارج از سامانه و واردکردن مرجع آن انجام شود.</Alert>
    {notice && <Alert tone="success" title="عملیات موفق">{notice}</Alert>}
    {actionError && <Alert tone="danger" title="عملیات ناموفق">{actionError}</Alert>}
    {report && <section className={styles.grid} aria-label="خلاصه دفترکل">
      <StatTile label="آماده پرداخت" value={toPersianDigits(totalFor("READY")?.count ?? "0")} detail={toman(totalFor("READY")?.netAmountRials ?? "0")} />
      <StatTile label="پرداخت‌شده" value={toPersianDigits(totalFor("PAID")?.count ?? "0")} detail={toman(totalFor("PAID")?.netAmountRials ?? "0")} />
      <StatTile label="نیازمند بررسی" value={toPersianDigits(totalFor("REVIEW")?.count ?? "0")} detail={toman(totalFor("REVIEW")?.netAmountRials ?? "0")} />
    </section>}
    <div className={styles.row} style={{ alignItems: "end", flexWrap: "wrap" }}>
      <Field label="فیلتر وضعیت"><Select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="">همه وضعیت‌ها</option><option value="READY">آماده پرداخت</option><option value="PAID">پرداخت‌شده</option><option value="REVIEW">نیازمند بررسی</option></Select></Field>
      <Button variant="secondary" onClick={() => void load()} disabled={loading || busy}>به‌روزرسانی</Button>
      {canReconcile && <Button onClick={() => void generate()} disabled={busy || loading}>ساخت تسویه‌های آماده</Button>}
    </div>
    {loading && <LoadingState label="در حال دریافت دفترکل تسویه…" />}
    {error && <ErrorState title="دریافت دفترکل ناموفق بود" description={error} action={<Button variant="secondary" onClick={() => void load()}>تلاش دوباره</Button>} />}
    {!loading && !error && report && <div className={styles.panel} style={{ overflowX: "auto" }}>
      <table className={styles.table} style={{ minWidth: 1050, width: "100%" }}>
        <thead><tr>{["فروشگاه", "سفارش اصلی", "سفارش فروشنده", "ناخالص", "نرخ کارمزد", "کارمزد", "خالص فروشنده", "وضعیت", "ثبت / پرداخت", "عملیات"].map((title) => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{report.rows.map((row) => <tr key={row.id}>
          <td>{row.storeName}</td><td>{row.orderNumber}</td><td>{row.sellerOrderNumber}</td>
          <td>{toman(row.grossAmountRials)}</td><td>{toPersianDigits(row.commissionBps / 100)}٪</td><td>{toman(row.commissionRials)}</td><td>{toman(row.netAmountRials)}</td>
          <td><Badge tone={STATUS[row.status]?.tone ?? "neutral"}>{STATUS[row.status]?.label ?? row.status}</Badge></td>
          <td>{formatJalaliDateTime(row.paidAt ?? row.createdAt)}{row.payoutReference && <small style={{ display: "block" }}>مرجع: {row.payoutReference}</small>}</td>
          <td>{row.status === "READY" && canReconcile && <Button size="sm" onClick={() => { setTarget(row); setActionError(null); }}>ثبت پرداخت</Button>}{row.status === "PAID" && <span>ثبت شده</span>}</td>
        </tr>)}</tbody>
      </table>
      {report.rows.length === 0 && <EmptyState title="رکوردی یافت نشد" description="برای این فیلتر هنوز تسویه‌ای در دفترکل ثبت نشده است." />}
    </div>}
    {target && <form className={styles.panel} onSubmit={markPaid}>
      <h2>ثبت پرداخت خارجی فروشنده: {target.storeName}</h2><p>مبلغ خالص: {toman(target.netAmountRials)} · سفارش {target.sellerOrderNumber}</p>
      <Field label="شناسه مرجع انتقال بانکی"><Input value={reference} onChange={(event) => setReference(toAsciiDigits(event.target.value))} required minLength={4} maxLength={160} /></Field>
      <Field label="یادداشت و مستند ثبت پرداخت"><Textarea value={note} onChange={(event) => setNote(event.target.value)} required minLength={10} maxLength={1000} /></Field>
      <div className={styles.row}><Button type="submit" disabled={busy}>تأیید ثبت پرداخت</Button><Button type="button" variant="secondary" onClick={() => setTarget(null)} disabled={busy}>انصراف</Button></div>
    </form>}
    <PayoutRequestsPanel />
    {stepUpDialog}
  </div>;
}

export default function AdminSellerSettlementsPage() {
  return <PermissionGate permission="finance:read">{({ me }) => <SettlementContent me={me} />}</PermissionGate>;
}
