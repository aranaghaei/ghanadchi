"use client";

import { useEffect, useState } from "react";
import { Alert, StatTile } from "@/components/ui/Surface";
import { apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";

type FinancialReport = {
  generatedAt: string;
  financial: {
    successfulPaymentCount: number;
    successfulPaymentAmountRials: string;
    pendingPaymentCount: number;
    pendingPaymentAmountRials: string;
    sellerOrderCountForPaidOrders: number;
    sellerOrderGrossAmountRials: string;
    platformFeeAmountRials: string | null;
    sellerPayoutAmountRials: string | null;
    payoutTrackingAvailable: boolean;
    note: string;
  };
  recentPayments: Array<{
    id: string;
    orderNumber: string;
    buyerOrganization: string;
    amountRials: string;
    currency: string;
    status: string;
    createdAt: string;
    succeededAt: string | null;
    sellers: Array<{ storeName: string; amountRials: string }>;
  }>;
  summary: { stalePaymentAttempts: number; staleCallbackInboxItems: number };
};

function rialToToman(value: string): number {
  return Number(BigInt(value) / 10n);
}

const STATUS_LABELS: Record<string, string> = {
  SUCCEEDED: "موفق",
  PENDING: "در انتظار",
  PROCESSING: "در حال پردازش",
  REQUIRES_RECONCILIATION: "نیازمند تطبیق",
  FAILED: "ناموفق",
  CANCELLED: "لغوشده",
  EXPIRED: "منقضی",
};

export default function AdminPaymentsPage() {
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<FinancialReport>("/admin/payments/reconciliation?limit=50")
      .then((result) => { if (active) setReport(result); })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "دریافت گزارش مالی ناموفق بود.");
      });
    return () => { active = false; };
  }, []);

  if (error) {
    return <div className="page-container" dir="rtl"><Alert tone="danger" title="خطا در دریافت گزارش مالی">{error}</Alert></div>;
  }
  if (!report) {
    return <div className="page-container" dir="rtl"><p role="status">در حال دریافت گزارش مالی واقعی…</p></div>;
  }

  const finance = report.financial;
  return (
    <div className="page-container" dir="rtl" style={{ display: "grid", gap: "1.25rem", paddingBlock: "1.5rem" }}>
      <header>
        <p style={{ color: "var(--text-muted)", margin: 0 }}>مدیریت پلتفرم · امور مالی</p>
        <h1 style={{ marginBlock: ".35rem" }}>گزارش مالی و پرداخت‌ها</h1>
        <p style={{ color: "var(--text-muted)" }}>خلاصه مستقیم از پرداخت‌های ثبت‌شده و سفارش‌های فروشندگان.</p>
      </header>

      <Alert tone="info" title="مبنای گزارش">
        مبالغ پرداختی از Payment Intentهای موفق و مبالغ فروشندگان از سفارش‌های متصل به پرداخت موفق استخراج شده‌اند. مبالغ ریالی به تومان تبدیل شده‌اند؛ رقم پرداخت موفق ناخالص است و بازپرداخت‌ها از آن کسر نشده‌اند.
      </Alert>

      <section aria-label="خلاصه مالی" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: ".85rem" }}>
        <StatTile label="مجموع ناخالص پرداخت موفق" value={formatToman(rialToToman(finance.successfulPaymentAmountRials))} detail={`${toPersianDigits(finance.successfulPaymentCount)} پرداخت موفق`} />
        <StatTile label="پرداخت‌های در انتظار" value={formatToman(rialToToman(finance.pendingPaymentAmountRials))} detail={`${toPersianDigits(finance.pendingPaymentCount)} پرداخت باز یا نیازمند تطبیق`} />
        <StatTile label="مجموع ناخالص سفارش فروشندگان" value={formatToman(rialToToman(finance.sellerOrderGrossAmountRials))} detail={`${toPersianDigits(finance.sellerOrderCountForPaidOrders)} سفارش فروشنده در سفارش‌های پرداخت‌شده`} />
        <StatTile label="کارمزد پلتفرم" value="محاسبه‌نشده" detail="قرارداد کارمزد تعریف نشده است" />
      </section>

      <Alert tone="warning" title="تسویه فروشندگان هنوز فعال نیست">
        {finance.note} در این گزارش هیچ مبلغی به‌عنوان طلب قطعی فروشنده یا پرداخت‌شده به او نمایش داده نمی‌شود.
      </Alert>

      <section style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-lg, 16px)", overflow: "hidden", background: "var(--surface, white)" }}>
        <div style={{ padding: "1rem 1.1rem", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>آخرین پرداخت‌ها</h2>
          <p style={{ color: "var(--text-muted)", margin: ".35rem 0 0", fontSize: ".85rem" }}>تا ۱۰ رکورد اخیر از پایگاه داده</p>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: "760px", borderCollapse: "collapse", textAlign: "right" }}>
            <thead><tr>{["شماره سفارش", "خریدار", "فروشندگان", "مبلغ پرداخت", "وضعیت", "تاریخ"].map((label) => <th key={label} scope="col" style={{ padding: ".8rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>{label}</th>)}</tr></thead>
            <tbody>
              {report.recentPayments.map((payment) => (
                <tr key={payment.id}>
                  <td style={{ padding: ".8rem", borderBottom: "1px solid var(--border)" }}>{payment.orderNumber}</td>
                  <td style={{ padding: ".8rem", borderBottom: "1px solid var(--border)" }}>{payment.buyerOrganization}</td>
                  <td style={{ padding: ".8rem", borderBottom: "1px solid var(--border)" }}>{payment.sellers.map((seller) => seller.storeName).join("، ") || "—"}</td>
                  <td style={{ padding: ".8rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>{formatToman(rialToToman(payment.amountRials))}</td>
                  <td style={{ padding: ".8rem", borderBottom: "1px solid var(--border)" }}><span>{STATUS_LABELS[payment.status] ?? payment.status}</span></td>
                  <td style={{ padding: ".8rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>{formatJalaliDateTime(payment.createdAt)}</td>
                </tr>
              ))}
              {report.recentPayments.length === 0 && <tr><td colSpan={6} style={{ padding: "1.5rem", textAlign: "center", color: "var(--text-muted)" }}>هنوز پرداختی ثبت نشده است.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section style={{ display: "flex", flexWrap: "wrap", gap: "1rem", color: "var(--text-muted)", fontSize: ".85rem" }}>
        <span>تلاش‌های پرداخت معوق: {toPersianDigits(report.summary.stalePaymentAttempts)}</span>
        <span>وب‌هوک‌های نیازمند بررسی: {toPersianDigits(report.summary.staleCallbackInboxItems)}</span>
        <span>به‌روزرسانی: {formatJalaliDateTime(report.generatedAt)}</span>
      </section>
    </div>
  );
}
