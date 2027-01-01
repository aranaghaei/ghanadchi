"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type PaymentRow = {
  id: string; orderId: string; orderNumber: string; orderStatus: string; status: string; amountRials: string; currency: string; createdAt: string; succeededAt: string | null;
  attempts: Array<{ id: string; status: string; provider: string; providerReferenceId: string | null; failureCode: string | null; amountRials: string; createdAt: string }>;
};
type PaymentsResponse = { summary: { total: number; successful: number; failed: number; pending: number; paidAmountRials: string }; items: PaymentRow[] };

const PAYMENT_LABELS: Record<string, string> = { SUCCEEDED: "موفق", FAILED: "ناموفق", PENDING: "در انتظار", PROCESSING: "در حال پردازش", REQUIRES_RECONCILIATION: "نیازمند تطبیق", CANCELLED: "لغو شده", EXPIRED: "منقضی", UNPAID: "پرداخت‌نشده" };
function toman(v: string) { try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function BuyerPaymentsPage() {
  const [data, setData] = useState<PaymentsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<PaymentsResponse>("/buyer/payments")
      .then((result) => { if (active) setData(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت پرداخت‌ها ناموفق بود."); });
    return () => { active = false; };
  }, []);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <LoadingState label="در حال دریافت پرداخت‌ها..." />;

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="فضای خریدار · مالی" title="پرداخت‌ها" description="وضعیت پرداخت سفارش‌ها، تلاش‌های پرداخت و کدهای پیگیری." />
      <div className={styles.metrics}>
        <StatTile label="پرداخت‌های موفق" value={toPersianDigits(data.summary.successful)} />
        <StatTile label="پرداخت‌های ناموفق" value={toPersianDigits(data.summary.failed)} />
        <StatTile label="در انتظار" value={toPersianDigits(data.summary.pending)} />
        <StatTile label="مبلغ پرداخت‌شده" value={toman(data.summary.paidAmountRials)} />
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>تاریخچه پرداخت‌ها</h2></div>
        {data.items.length === 0 ? <p className={styles.panelSubtitle}>پرداختی ثبت نشده است.</p> : (
          <div className={styles.detailList}>
            {data.items.map((row) => (
              <div key={row.id} className={styles.detailRow}>
                <Link href={`/buyer/orders/${row.orderId}`} className={styles.cellLink}>{row.orderNumber}</Link>
                <StatusBadge status={row.status.toLowerCase()} label={PAYMENT_LABELS[row.status] ?? row.status} />
                <span>{toman(row.amountRials)}</span>
                <span>{formatJalaliDateTime(row.createdAt)}</span>
                <span dir="ltr">{row.attempts[0]?.providerReferenceId ?? row.attempts[0]?.failureCode ?? "—"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
