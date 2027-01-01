"use client";

import { useEffect, useState } from "react";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type TransactionRow = {
  id: string; status: string; provider: string; amountRials: string; currency: string; providerReferenceId: string | null; failureCode: string | null; createdAt: string;
  paymentIntent: { status: string; order: { orderNumber: string; status: string; buyerOrganization: { name: string } } };
  refundRequests: Array<{ id: string; status: string; amountRials: string }>;
};
type TransactionsResponse = { items: TransactionRow[]; summary: Array<{ status: string; count: number; amountRials: string }> };
type CommissionsResponse = { summary: Array<{ status: string; count: number; grossAmountRials: string; commissionRials: string; netAmountRials: string }>; items: Array<{ id: string; orderNumber: string; storeName: string; status: string; commissionRials: string; netAmountRials: string; createdAt: string }> };
function toman(v: string) { try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionsResponse | null>(null);
  const [commissions, setCommissions] = useState<CommissionsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<TransactionsResponse>("/admin/finance/transactions?limit=50"),
      apiRequest<CommissionsResponse>("/admin/finance/commissions?limit=20"),
    ])
      .then(([t, c]) => { if (!active) return; setTransactions(t); setCommissions(c); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت تراکنش‌ها ناموفق بود."); });
    return () => { active = false; };
  }, []);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!transactions || !commissions) return <LoadingState label="در حال دریافت اطلاعات مالی..." />;

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · جریان مالی" title="تراکنش‌ها و کارمزدها" description="گزارش واقعی تراکنش‌های پرداخت و کارمزد تسویه فروشندگان." />
      <div className={styles.metrics}>
        {transactions.summary.slice(0, 4).map((row) => (
          <StatTile key={row.status} label={`تراکنش ${row.status}`} value={toPersianDigits(row.count)} detail={toman(row.amountRials)} />
        ))}
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>آخرین تراکنش‌های پرداخت</h2></div>
        {transactions.items.length === 0 ? <p className={styles.panelSubtitle}>تراکنشی ثبت نشده است.</p> : transactions.items.map((row) => (
          <div key={row.id} className={styles.listItem}>
            <div className={styles.listHead}>
              <strong className={styles.listTitle}>{row.paymentIntent.order.orderNumber} — {row.paymentIntent.order.buyerOrganization.name}</strong>
              <StatusBadge status={row.status.toLowerCase()} label={row.status} />
            </div>
            <span className={styles.listMeta}>
              مبلغ: {toman(row.amountRials)} • درگاه: {row.provider} • {formatJalaliDateTime(row.createdAt)} • مرجع: <span dir="ltr">{row.providerReferenceId ?? row.failureCode ?? "—"}</span>
              {row.refundRequests.length > 0 ? ` • بازگشت وجه: ${row.refundRequests.map((refund) => `${refund.status} (${toman(refund.amountRials)})`).join("، ")}` : ""}
            </span>
          </div>
        ))}
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>گزارش کارمزدها</h2></div>
        <div className={styles.metrics}>
          {commissions.summary.map((row) => (
            <StatTile key={row.status} label={`تسویه ${row.status}`} value={toPersianDigits(row.count)} detail={`ناخالص ${toman(row.grossAmountRials)} • کارمزد ${toman(row.commissionRials)} • خالص ${toman(row.netAmountRials)}`} />
          ))}
        </div>
        {commissions.items.map((row) => (
          <div key={row.id} className={styles.detailRow}>
            <span>{row.orderNumber}</span><span>{row.storeName}</span><span>{row.status}</span><span>کارمزد: {toman(row.commissionRials)}</span><span>خالص: {toman(row.netAmountRials)}</span><span>{formatJalaliDateTime(row.createdAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
