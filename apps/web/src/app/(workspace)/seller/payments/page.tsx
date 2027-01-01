"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, LoadingState, type BadgeTone } from "@/components/ui/Feedback";
import { Field, Input, Textarea } from "@/components/ui/Form";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api/client";
import { createSellerPayoutRequest, getSellerPayments, type SellerPaymentOverview } from "@/lib/api/seller";
import { formatJalaliDateTime, formatToman, toLatinDigits, toPersianDigits } from "@/lib/format/persian";
import ws from "@/components/workspace/workspace.module.css";
import styles from "../_components/seller.module.css";

const PAYMENT_LABELS: Record<string, string> = {
  PAID: "پرداخت تأییدشده", PENDING: "در انتظار پرداخت", INITIATING: "در حال ایجاد پرداخت",
  FAILED: "پرداخت ناموفق", EXPIRED: "منقضی‌شده", NOT_STARTED: "پرداخت آغاز نشده",
  REQUIRES_RECONCILIATION: "نیازمند بررسی مالی", PROCESSING: "در حال پردازش", CANCELLED: "لغو شده",
};
const SETTLEMENT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  READY: { label: "آماده تسویه", tone: "warning" },
  PAID: { label: "تسویه‌شده", tone: "success" },
  REVIEW: { label: "نیازمند بررسی", tone: "danger" },
};
const PAYOUT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "در انتظار بررسی", tone: "warning" },
  APPROVED: { label: "تأییدشده", tone: "info" },
  PAID: { label: "پرداخت‌شده", tone: "success" },
  REJECTED: { label: "ردشده", tone: "danger" },
  CANCELLED: { label: "لغو شده", tone: "neutral" },
};

/** Converts an integer string in Rial to Toman for display. */
function rialToToman(value: string | null | undefined): number {
  if (!value) return 0;
  try { return Number(BigInt(value) / 10n); } catch { return 0; }
}

export default function SellerPaymentsPage() {
  const { notify } = useToast();
  const [data, setData] = useState<SellerPaymentOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [amountToman, setAmountToman] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try { setData(await getSellerPayments()); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "دریافت اطلاعات مالی ناموفق بود."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submitPayout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = toLatinDigits(amountToman).replace(/[,٬\s]/g, "").trim();
    if (!/^\d{1,14}$/.test(raw) || BigInt(raw) <= 0n) return notify("مبلغ را به تومان و عدد صحیح وارد کنید.", "error");
    const amountRials = (BigInt(raw) * 10n).toString();
    setSaving(true);
    try {
      const result = await createSellerPayoutRequest({ amountRials, note: note.trim() || undefined });
      notify(result.message || "درخواست تسویه ثبت شد.", "success");
      setAmountToman(""); setNote("");
      await load();
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "ثبت درخواست تسویه ناموفق بود.", "error");
    } finally { setSaving(false); }
  };

  const summary = data?.summary;
  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فضای تأمین‌کننده · مالی"
        title="مالی، کارمزد و تسویه"
        description={data?.storeName ? `فروش، درآمد، کارمزد و تسویه‌های فروشگاه ${data.storeName}` : "فروش، درآمد، کارمزد و تسویه‌های فروشگاه شما"}
        action={<Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void load(); }}>به‌روزرسانی</Button>}
      />

      {error && <Alert tone="danger" title="بارگذاری ناموفق">{error}</Alert>}
      {loading && !data && !error && <LoadingState label="در حال دریافت اطلاعات مالی…" />}

      {data && summary && (
        <>
          <section className={styles.grid} aria-label="خلاصه مالی">
            <StatTile label="فروش پرداخت‌شده" value={formatToman(rialToToman(summary.paidAmountRials))} detail={`${toPersianDigits(summary.paidOrderCount)} سفارش پرداخت‌شده`} />
            <StatTile label="درآمد خالص فروشنده" value={formatToman(rialToToman(summary.netRevenueRials))} detail={`از ${toPersianDigits(summary.settlementCount)} تسویه`} />
            <StatTile label="کارمزد پلتفرم" value={formatToman(rialToToman(summary.commissionRials))} detail={`از فروش ناخالص ${formatToman(rialToToman(summary.grossSettledRials))}`} />
            <StatTile label="موجودی قابل درخواست تسویه" value={formatToman(rialToToman(summary.availableForPayoutRials))} detail={`در انتظار: ${formatToman(rialToToman(summary.openPayoutRequestsRials))}`} />
            <StatTile label="تسویه‌های پرداخت‌شده" value={formatToman(rialToToman(summary.paidOutRials))} detail="ثبت‌شده توسط مدیریت" />
            <StatTile label="در انتظار پرداخت خریدار" value={formatToman(rialToToman(summary.pendingAmountRials))} detail={`${toPersianDigits(summary.pendingOrderCount)} سفارش`} />
          </section>

          <section className={ws.panel}>
            <div className={ws.panelHeader}>
              <h2 className={ws.panelTitle}>ثبت درخواست تسویه</h2>
              <p className={ws.panelSubtitle}>درخواست تسویه فقط برای مبلغ تسویه‌های آماده و بدون درخواست باز ثبت می‌شود. پرداخت توسط مدیریت انجام می‌گردد.</p>
            </div>
            <form onSubmit={submitPayout} noValidate>
              <div className={ws.formGrid}>
                <Field label="مبلغ درخواست (تومان)" htmlFor="payout-amount" required hint={`حداکثر قابل درخواست: ${formatToman(rialToToman(summary.availableForPayoutRials))}`}>
                  <Input id="payout-amount" inputMode="numeric" value={amountToman} onChange={(e) => setAmountToman(e.target.value)} placeholder="مثلاً ۵٬۰۰۰٬۰۰۰" />
                </Field>
                <div style={{ gridColumn: "1 / -1" }}>
                  <Field label="توضیح (اختیاری)" htmlFor="payout-note">
                    <Textarea id="payout-note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                  </Field>
                </div>
              </div>
              <div className={ws.actionRow}>
                <Button type="submit" loading={saving} disabled={BigInt(summary.availableForPayoutRials || "0") <= 0n}>ثبت درخواست تسویه</Button>
              </div>
            </form>
          </section>

          <section style={{ display: "grid", gap: "var(--space-3)" }}>
            <h2 style={{ fontSize: "var(--text-lg)" }}>تسویه‌ها و کارمزدها</h2>
            {data.settlements.length === 0 ? (
              <EmptyState title="تسویه‌ای ثبت نشده است" description="برای سفارش‌های تکمیل‌شده و پرداخت‌شده، ردیف تسویه با مبلغ کارمزد ساخته می‌شود." />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>سفارش فروشنده</th><th>سفارش کل</th><th className={styles.numeric}>ناخالص</th><th className={styles.numeric}>کارمزد</th><th className={styles.numeric}>خالص فروشنده</th><th>وضعیت</th><th>تاریخ / مرجع پرداخت</th></tr></thead>
                  <tbody>
                    {data.settlements.map((row) => (
                      <tr key={row.id}>
                        <td>{row.sellerOrderNumber}</td>
                        <td>{row.orderNumber}</td>
                        <td className={styles.numeric}>{formatToman(rialToToman(row.grossAmountRials))}</td>
                        <td className={styles.numeric}>{formatToman(rialToToman(row.commissionRials))} <span className={styles.meta}>({toPersianDigits(row.commissionBps / 100)}٪)</span></td>
                        <td className={styles.numeric}><strong>{formatToman(rialToToman(row.netAmountRials))}</strong></td>
                        <td><Badge tone={SETTLEMENT_STATUS[row.status]?.tone ?? "neutral"}>{SETTLEMENT_STATUS[row.status]?.label ?? row.status}</Badge></td>
                        <td>{formatJalaliDateTime(row.paidAt ?? row.createdAt)}{row.payoutReference ? <span className={styles.meta}> · مرجع: {row.payoutReference}</span> : null}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section style={{ display: "grid", gap: "var(--space-3)" }}>
            <h2 style={{ fontSize: "var(--text-lg)" }}>درخواست‌های تسویه و وضعیت آن‌ها</h2>
            {data.payoutRequests.length === 0 ? (
              <EmptyState title="درخواست تسویه‌ای ثبت نشده است" description="پس از آماده‌شدن تسویه‌ها می‌توانید درخواست تسویه ثبت کنید." />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>تاریخ ثبت</th><th className={styles.numeric}>مبلغ</th><th>وضعیت</th><th>مرجع پرداخت</th><th>توضیح</th></tr></thead>
                  <tbody>
                    {data.payoutRequests.map((request) => (
                      <tr key={request.id}>
                        <td>{formatJalaliDateTime(request.createdAt)}</td>
                        <td className={styles.numeric}>{formatToman(rialToToman(request.amountRials))}</td>
                        <td><Badge tone={PAYOUT_STATUS[request.status]?.tone ?? "neutral"}>{PAYOUT_STATUS[request.status]?.label ?? request.status}</Badge></td>
                        <td>{request.payoutReference || "—"}</td>
                        <td>{request.note || "—"}{request.adminNote ? <span className={styles.meta}> · پاسخ مدیریت: {request.adminNote}</span> : null}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section style={{ display: "grid", gap: "var(--space-3)" }}>
            <h2 style={{ fontSize: "var(--text-lg)" }}>تاریخچه پرداخت سفارش‌ها</h2>
            {data.rows.length === 0 ? (
              <EmptyState title="پرداختی ثبت نشده است" description="پرداخت‌های موفق خریداران برای سفارش‌های این فروشگاه اینجا نمایش داده می‌شود." />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>سفارش فروشنده</th><th>شماره سفارش</th><th>تاریخ</th><th className={styles.numeric}>مبلغ</th><th>وضعیت پرداخت</th><th>کد مرجع</th><th>زمان پرداخت</th></tr></thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr key={row.id}>
                        <td>{row.sellerOrderNumber}</td>
                        <td>{row.orderNumber}</td>
                        <td>{formatJalaliDateTime(row.createdAt)}</td>
                        <td className={styles.numeric}>{formatToman(rialToToman(row.amountRials))}</td>
                        <td><Badge tone={row.paymentStatus === "PAID" ? "success" : "warning"}>{PAYMENT_LABELS[row.paymentStatus] ?? row.paymentStatus}</Badge></td>
                        <td>{row.providerReference ?? "—"}</td>
                        <td>{row.paidAt ? formatJalaliDateTime(row.paidAt) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <Alert tone="info" title="نکته">{data.note}</Alert>
        </>
      )}
    </main>
  );
}
