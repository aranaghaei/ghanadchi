"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";

type SellerPaymentRow = {
  id: string;
  sellerOrderNumber: string;
  orderNumber: string;
  orderStatus: string;
  currency: string;
  amountRials: string;
  paymentStatus: string;
  paidAt: string | null;
  providerReference: string | null;
  createdAt: string;
};
type SellerPaymentsResponse = {
  storeName: string;
  summary: {
    orderCount: number;
    paidOrderCount: number;
    pendingOrderCount: number;
    paidAmountRials: string;
    pendingAmountRials: string;
    payoutStatus: string;
  };
  rows: SellerPaymentRow[];
  note: string;
};

const PAYMENT_LABELS: Record<string, string> = {
  PAID: "پرداخت تأییدشده",
  PENDING: "در انتظار پرداخت",
  INITIATING: "در حال ایجاد پرداخت",
  FAILED: "پرداخت ناموفق",
  EXPIRED: "منقضی‌شده",
  NOT_STARTED: "پرداخت آغاز نشده",
  REQUIRES_RECONCILIATION: "نیازمند بررسی مالی",
};

export default function SellerPaymentsPage() {
  const [data, setData] = useState<SellerPaymentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<SellerPaymentsResponse>("/seller/payments")
      .then((result) => { if (active) setData(result); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "دریافت اطلاعات مالی ناموفق بود.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <main className="space-y-6" dir="rtl">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">فضای تأمین‌کننده · مالی</p>
        <h1 className="text-2xl font-bold">پرداخت‌ها و گزارش مالی</h1>
        <p className="text-sm text-muted-foreground">{data?.storeName ? `گزارش پرداخت‌های ${data.storeName}` : "پرداخت سفارش‌های فروشگاه شما"}</p>
      </header>

      {loading && <p className="rounded-lg border p-4">در حال دریافت اطلاعات مالی…</p>}
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{error}</p>}
      {data && <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric title="مجموع سفارش‌ها" value={toPersianDigits(data.summary.orderCount)} detail="سفارش‌های ثبت‌شده فروشگاه" />
          <Metric title="پرداخت تأییدشده" value={formatRialsAsToman(data.summary.paidAmountRials)} detail={`${toPersianDigits(data.summary.paidOrderCount)} سفارش پرداخت‌شده`} />
          <Metric title="در انتظار پرداخت" value={formatRialsAsToman(data.summary.pendingAmountRials)} detail={`${toPersianDigits(data.summary.pendingOrderCount)} سفارش با پرداخت ناتمام`} />
          <Metric title="وضعیت تسویه بانکی" value="فعال نیست" detail="پرداخت مستقیم به فروشنده هنوز پیاده‌سازی نشده" />
        </section>

        <section className="overflow-hidden rounded-xl border">
          <div className="border-b p-4"><h2 className="font-semibold">وضعیت پرداخت سفارش‌ها</h2></div>
          {data.rows.length === 0 ? <p className="p-6 text-center text-muted-foreground">هنوز سفارشی برای این فروشگاه ثبت نشده است.</p> :
            <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm">
              <thead className="bg-muted/50"><tr>{["سفارش فروشنده", "شماره سفارش", "تاریخ", "مبلغ", "وضعیت پرداخت", "کد مرجع", "زمان پرداخت"].map((title) => <th key={title} className="p-3 text-right font-medium">{title}</th>)}</tr></thead>
              <tbody>{data.rows.map((row) => <tr key={row.id} className="border-t">
                <td className="p-3 font-medium">{row.sellerOrderNumber}</td>
                <td className="p-3">{row.orderNumber}</td>
                <td className="p-3">{formatJalaliDateTime(row.createdAt)}</td>
                <td className="p-3">{formatRialsAsToman(row.amountRials)}</td>
                <td className="p-3"><span className={`rounded-full px-2 py-1 ${row.paymentStatus === "PAID" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{PAYMENT_LABELS[row.paymentStatus] ?? row.paymentStatus}</span></td>
                <td className="p-3 font-mono">{row.providerReference ?? "—"}</td>
                <td className="p-3">{row.paidAt ? formatJalaliDateTime(row.paidAt) : "—"}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{data.note}</p>
      </>}
    </main>
  );
}

function Metric({ title, value, detail }: { title: string; value: string; detail: string }) {
  return <article className="rounded-xl border p-4"><p className="text-sm text-muted-foreground">{title}</p><p className="mt-2 text-xl font-bold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></article>;
}

function formatRialsAsToman(amountRials: string): string {
  const amountToman = BigInt(amountRials) / 10n;
  return formatToman(Number(amountToman));
}
