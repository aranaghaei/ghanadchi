"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/Feedback";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { ApiError } from "@/lib/api/client";
import { getSellerPayments, listSellerOrders, listSellerProducts, type SellerPaymentOverview, type SellerOrderRow, type SellerOffer } from "@/lib/api/seller";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "./_components/seller.module.css";

function rialToToman(value: string | null | undefined): number {
  if (!value) return 0;
  try { return Number(BigInt(value) / 10n); } catch { return 0; }
}

export default function SellerDashboardPage() {
  const [offers, setOffers] = useState<SellerOffer[]>([]);
  const [orders, setOrders] = useState<SellerOrderRow[]>([]);
  const [payments, setPayments] = useState<SellerPaymentOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [productRes, orderRes, paymentRes] = await Promise.all([listSellerProducts(), listSellerOrders(), getSellerPayments()]);
      setOffers(productRes.items ?? []);
      setOrders(Array.isArray(orderRes) ? orderRes : []);
      setPayments(paymentRes);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت اطلاعات داشبورد ناموفق بود.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const pendingOrders = orders.filter((o) => o.status === "PENDING_CONFIRMATION").length;
  const activeOrders = orders.filter((o) => ["CONFIRMED", "PROCESSING", "READY_TO_SHIP"].includes(o.status)).length;
  const activeOffers = offers.filter((o) => o.product.status === "ACTIVE" && o.status === "ACTIVE").length;

  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فضای تأمین‌کننده · نمای کلی"
        title="داشبورد تأمین‌کننده"
        description={payments?.storeName ? `خلاصه واقعی فروشگاه ${payments.storeName}` : "خلاصه واقعی فروشگاه شما"}
        action={<Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void load(); }}>به‌روزرسانی</Button>}
      />

      {error && <Alert tone="danger" title="بارگذاری ناموفق">{error}</Alert>}
      {loading && offers.length === 0 && orders.length === 0 && !payments && !error && <LoadingState label="در حال دریافت اطلاعات…" />}

      {!loading || offers.length > 0 || orders.length > 0 || payments ? (
        <>
          <section className={styles.grid}>
            <StatTile label="کالاهای فعال" value={toPersianDigits(activeOffers)} detail={`از ${toPersianDigits(offers.length)} کالا`} />
            <StatTile label="سفارش‌های در انتظار تأیید" value={toPersianDigits(pendingOrders)} detail={`از ${toPersianDigits(orders.length)} سفارش`} />
            <StatTile label="سفارش‌های در جریان" value={toPersianDigits(activeOrders)} detail="تأییدشده تا آماده ارسال" />
            <StatTile label="درآمد خالص" value={formatToman(rialToToman(payments?.summary.netRevenueRials))} detail="از دفترکل تسویه" />
            <StatTile label="قابل درخواست تسویه" value={formatToman(rialToToman(payments?.summary.availableForPayoutRials))} detail="تسویه‌های آماده" />
          </section>

          <div className={styles.row}>
            <Link href="/seller/products" className={buttonClasses("primary", "sm")}>مدیریت محصولات</Link>
            <Link href="/seller/orders" className={buttonClasses("secondary", "sm")}>سفارش‌های دریافتی</Link>
            <Link href="/seller/inventory" className={buttonClasses("secondary", "sm")}>موجودی انبار</Link>
            <Link href="/seller/payments" className={buttonClasses("secondary", "sm")}>مالی و تسویه</Link>
          </div>

          <section style={{ display: "grid", gap: "var(--space-3)" }}>
            <h2 style={{ fontSize: "var(--text-lg)" }}>آخرین سفارش‌های دریافتی</h2>
            {orders.length === 0 ? (
              <EmptyState title="سفارشی ثبت نشده است" description="سفارش‌های خریداران برای فروشگاه شما اینجا نمایش داده می‌شود." />
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>شماره</th><th>تاریخ</th><th>خریدار</th><th>اقلام</th><th className={styles.numeric}>مبلغ</th><th>وضعیت</th></tr></thead>
                  <tbody>
                    {orders.slice(0, 8).map((order) => (
                      <tr key={order.id}>
                        <td>{order.sellerOrderNumber}</td>
                        <td>{formatJalaliDateTime(order.createdAt)}</td>
                        <td>{order.order.buyerOrganization.name}</td>
                        <td>{toPersianDigits(order.items.length)}</td>
                        <td className={styles.numeric}>{formatToman(rialToToman(order.totalAmount))}</td>
                        <td>{order.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
