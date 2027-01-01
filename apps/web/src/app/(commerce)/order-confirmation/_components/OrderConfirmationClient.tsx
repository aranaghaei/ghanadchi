"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { StatusBadge, Skeleton } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { Alert } from "@/components/ui/Surface";
import { ApiError } from "@/lib/api/client";
import { getBuyerOrder, type BuyerOrder } from "@/lib/api/commerce";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../../commerce.module.css";

function rialToToman(v: string | number | undefined) { if (v == null) return 0; return Number(BigInt(String(v)) / 10n); }
const STATUS_LABELS: Record<string, string> = { PENDING_CONFIRMATION: "در انتظار تأیید", CONFIRMED: "تأیید شده", PROCESSING: "در حال پردازش", READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده", DELIVERED: "تحویل شده", COMPLETED: "تکمیل شده", CANCELLED: "لغو شده", REJECTED: "رد شده" };

export function OrderConfirmationClient() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const payment = params.get("payment"); // success | failed | pending
  const [order, setOrder] = useState<BuyerOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(orderId));

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      getBuyerOrder(orderId)
        .then((data) => { if (active) setOrder(data); })
        .catch((e) => { if (active) setError(e instanceof ApiError ? e.message : "امکان دریافت جزئیات سفارش وجود ندارد."); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [orderId]);

  return (
    <div className={styles.page} style={{ paddingBlock: "var(--space-6) var(--space-10)" }}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "نتیجه سفارش" }]} />
      <div className={styles.receipt} style={{ marginBlockStart: "var(--space-5)" }}>
        <span style={{ fontSize: "2.2rem" }} aria-hidden="true">{payment === "success" ? "✅" : payment === "failed" ? "⚠️" : "🧾"}</span>
        <h1 style={{ marginBlockStart: "var(--space-3)", fontSize: "var(--text-2xl)" }}>
          {payment === "success" ? "پرداخت با موفقیت ثبت شد" : payment === "failed" ? "پرداخت ناموفق بود" : "وضعیت سفارش"}
        </h1>
        <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>
          {payment === "success"
            ? "پرداخت شما دریافت شد. وضعیت نهایی سفارش و رزرو موجودی بر اساس تأیید سمت سرور ثبت می‌شود."
            : payment === "failed"
            ? "پرداخت انجام نشد یا لغو شد. اگر مبلغی کسر شده باشد، وضعیت نهایی از طریق استعلام سرور مشخص می‌شود."
            : "جزئیات سفارش را در زیر مشاهده می‌کنید."}
        </p>

        {payment === "failed" && <div style={{ marginBlockStart: "var(--space-4)" }}><Alert tone="warning" title="سفارشی ایجاد شده اما پرداخت نشده است">می‌توانید از بخش سفارش‌ها دوباره اقدام به پرداخت کنید (در صورت پشتیبانی جریان پرداخت مجدد).</Alert></div>}
        {error && <div style={{ marginBlockStart: "var(--space-4)" }}><Alert tone="danger">{error}</Alert></div>}
        {loading && <Skeleton lines={6} />}

        {order && (
          <section style={{ marginBlockStart: "var(--space-7)" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <h2 style={{ fontSize: "var(--text-lg)" }}>جزئیات سفارش</h2>
              <StatusBadge status={order.status === "CONFIRMED" || order.status === "COMPLETED" ? "approved" : order.status === "CANCELLED" || order.status === "REJECTED" ? "cancelled" : "pending"} label={STATUS_LABELS[order.status] ?? order.status} />
            </div>
            <div className={styles.receiptRow}><span>شماره سفارش</span><strong>{order.orderNumber}</strong></div>
            <div className={styles.receiptRow}><span>تاریخ ثبت</span><strong>{formatJalaliDateTime(order.placedAt)}</strong></div>
            <div className={styles.receiptRow}><span>مبلغ کل</span><strong>{formatToman(rialToToman(order.totalAmount))}</strong></div>
            <div className={styles.receiptRow}><span>وضعیت پرداخت</span><strong>{order.paymentIntent?.status === "SUCCEEDED" ? "پرداخت شده" : order.paymentIntent?.status ? `وضعیت: ${order.paymentIntent.status}` : "در انتظار پرداخت/ثبت"}</strong></div>

            {(order.sellerOrders ?? []).map((so) => (
              <div key={so.sellerOrderNumber} style={{ marginBlockStart: "var(--space-4)", padding: "var(--space-3)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                  <strong>{so.store?.name ?? "فروشنده"}</strong>
                  <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{so.sellerOrderNumber} • {STATUS_LABELS[so.status] ?? so.status}</span>
                </div>
                {(so.items ?? []).map((item, idx) => (
                  <div key={idx} className={styles.receiptRow}>
                    <span>{item.productTitle} × {toPersianDigits(Number(item.quantity))} {item.productUnit}</span>
                    <strong>{formatToman(rialToToman(item.lineTotalAmount))}</strong>
                  </div>
                ))}
                <div className={styles.receiptRow}><span>جمع فروشنده</span><strong>{formatToman(rialToToman(so.totalAmount))}</strong></div>
              </div>
            ))}

            {order.shippingAddressSnapshot && (
              <>
                <h3 style={{ marginBlockStart: "var(--space-6)", fontSize: "var(--text-base)" }}>نشانی ارسال</h3>
                <p style={{ color: "var(--foreground-muted)", marginBlockStart: "var(--space-2)", lineHeight: 1.8 }}>
                  {order.shippingAddressSnapshot.recipient} — {order.shippingAddressSnapshot.province}، {order.shippingAddressSnapshot.city}، {order.shippingAddressSnapshot.addressLine} (کدپستی: {order.shippingAddressSnapshot.postalCode})
                </p>
              </>
            )}
          </section>
        )}

        {!orderId && <Alert tone="info" title="شناسه سفارش مشخص نیست">برای مشاهده جزئیات، از لیست سفارش‌ها وارد شوید.</Alert>}

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", marginBlockStart: "var(--space-6)" }}>
          <Link href="/buyer/orders" className={buttonClasses("primary")}>سفارش‌های من</Link>
          <Link href="/products" className={buttonClasses("secondary")}>بازگشت به کاتالوگ</Link>
        </div>
      </div>
    </div>
  );
}
