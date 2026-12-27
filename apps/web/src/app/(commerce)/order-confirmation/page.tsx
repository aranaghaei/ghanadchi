import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { Alert, DemoNotice } from "@/components/ui/Surface";
import { DEMO_ORDERS, ORDER_STATUS_LABELS } from "@/lib/mock/workspace";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../commerce.module.css";

export const metadata: Metadata = { title: "نمونه صفحه تأیید سفارش" };

export default function OrderConfirmationPage() {
  const sample = DEMO_ORDERS[1];

  return (
    <div className={styles.page} style={{ paddingBlock: "var(--space-6) var(--space-10)" }}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "نمونه تأیید سفارش" }]} />
      <div className={styles.receipt} style={{ marginBlockStart: "var(--space-5)" }}>
        <span style={{ fontSize: "2.2rem" }} aria-hidden="true">▧</span>
        <h1 style={{ marginBlockStart: "var(--space-3)", fontSize: "var(--text-2xl)" }}>ساختار صفحه تأیید سفارش</h1>
        <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>
          این صفحه نحوه نمایش پیش‌فاکتور و پیگیری سفارش را پیش از اتصال سرویس سفارش نشان می‌دهد. هیچ سفارش جدیدی ثبت نشده و پرداختی صورت نگرفته است.
        </p>

        <div style={{ marginBlockStart: "var(--space-5)" }}>
          <Alert tone="warning" title="سفارش واقعی ثبت نشد">هیچ پیش‌فاکتور یا تراکنش معتبری در این صفحه ایجاد نشده است.</Alert>
        </div>

        {sample && (
          <section style={{ marginBlockStart: "var(--space-7)" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <h2 style={{ fontSize: "var(--text-lg)" }}>نمونه رکورد سفارش (داده نمایشی)</h2>
              <StatusBadge status={sample.status} label={ORDER_STATUS_LABELS[sample.status] ?? sample.status} />
            </div>
            <div className={styles.receiptRow}><span>شماره نمونه</span><strong>{sample.code}</strong></div>
            <div className={styles.receiptRow}><span>تاریخ ثبت نمونه</span><strong>{formatJalaliDateTime(sample.createdAt)}</strong></div>
            <div className={styles.receiptRow}><span>تأمین‌کننده</span><strong>{sample.supplierName}</strong></div>
            <div className={styles.receiptRow}><span>شهر تحویل</span><strong>{sample.shippingCity}</strong></div>
            {sample.lines.map((line) => (
              <div key={line.productSlug} className={styles.receiptRow}>
                <span>{line.title} × {toPersianDigits(line.quantity)} {line.unit}</span>
                <strong>{formatToman(line.unitPrice * line.quantity)}</strong>
              </div>
            ))}
            <div className={styles.receiptRow}><span>مجموع نمونه</span><strong>{formatToman(sample.total)}</strong></div>
            <div className={styles.receiptRow}><span>وضعیت پرداخت نمونه</span><strong>{sample.paymentStatus === "paid" ? "پرداخت‌شده (نمونه)" : "پرداخت‌نشده"}</strong></div>

            <h3 style={{ marginBlockStart: "var(--space-6)", fontSize: "var(--text-base)" }}>روند پیگیری نمونه</h3>
            <ol className={styles.receiptRow} style={{ display: "grid", gap: "var(--space-3)", border: 0, padding: 0 }}>
              {sample.trackingEvents.map((event) => (
                <li key={event.at}>
                  <strong>{event.title}</strong> · {formatJalaliDateTime(event.at)}
                  <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-xs)", marginBlockStart: "0.25rem" }}>{event.description}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        <div style={{ marginBlockStart: "var(--space-6)" }}><DemoNotice text="پس از اتصال سرویس سفارش، شماره سفارش واقعی، پیش‌فاکتور قابل چاپ و وضعیت پرداخت در اینجا نمایش داده می‌شود." /></div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", marginBlockStart: "var(--space-6)" }}>
          <Link href="/buyer/orders" className={buttonClasses("primary")}>تاریخچه سفارش‌های نمونه</Link>
          <Link href="/products" className={buttonClasses("secondary")}>بازگشت به کاتالوگ</Link>
        </div>
      </div>
    </div>
  );
}
