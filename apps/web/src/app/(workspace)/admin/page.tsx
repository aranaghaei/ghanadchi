"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type Dashboard = {
  users: { total: number; active: number; suspended: number };
  buyers: { organizations: number };
  sellers: { total: number; active: number; pendingVerification: number };
  products: { total: number; active: number; pendingReview: number };
  orders: { total: number; pending: number };
  sales: { totalRials: string; currency: string };
  payments: { successful: number; failed: number; pending: number; unknown: number };
  tickets: { open: number; inProgress: number; closed: number; total: number };
  finance: { pendingRefunds: number; pendingPayouts: number; pendingPayoutAmountRials: string };
  recentOrders: Array<{ id: string; orderNumber: string; status: string; totalAmount: string; placedAt: string; buyerOrganization: { name: string }; paymentStatus: string | null }>;
  recentTickets: Array<{ id: string; ticketNumber: string; audience: string; subject: string; status: string; priority: string; createdAt: string }>;
};
const ORDER_LABELS: Record<string, string> = { PENDING_CONFIRMATION: "در انتظار تأیید", CONFIRMED: "تأیید شده", PROCESSING: "در حال پردازش", SHIPPED: "ارسال شده", DELIVERED: "تحویل شده", COMPLETED: "تکمیل شده", CANCELLED: "لغو شده", REJECTED: "ردشده" };
function toman(v: string) { try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function AdminDashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<Dashboard>("/admin/dashboard")
      .then((result) => { if (active) setData(result); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت آمار داشبورد ناموفق بود."); });
    return () => { active = false; };
  }, []);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <LoadingState label="در حال دریافت آمار واقعی سیستم..." />;

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · داشبورد" title="داشبورد مدیریت" description="تمام آمار از پایگاه داده واقعی سیستم محاسبه می‌شوند." />
      <div className={styles.metrics}>
        <StatTile label="تعداد کاربران" value={toPersianDigits(data.users.total)} detail={`فعال: ${toPersianDigits(data.users.active)} • تعلیق: ${toPersianDigits(data.users.suspended)}`} />
        <StatTile label="سازمان‌های خریدار" value={toPersianDigits(data.buyers.organizations)} />
        <StatTile label="فروشندگان" value={toPersianDigits(data.sellers.total)} detail={`فعال: ${toPersianDigits(data.sellers.active)} • در انتظار تأیید: ${toPersianDigits(data.sellers.pendingVerification)}`} />
        <StatTile label="محصولات" value={toPersianDigits(data.products.total)} detail={`فعال: ${toPersianDigits(data.products.active)} • در انتظار بررسی: ${toPersianDigits(data.products.pendingReview)}`} />
        <StatTile label="سفارش‌ها" value={toPersianDigits(data.orders.total)} detail={`در انتظار: ${toPersianDigits(data.orders.pending)}`} />
        <StatTile label="فروش کل" value={toman(data.sales.totalRials)} />
        <StatTile label="پرداخت‌های موفق" value={toPersianDigits(data.payments.successful)} detail={`ناموفق: ${toPersianDigits(data.payments.failed)} • در انتظار: ${toPersianDigits(data.payments.pending)}`} />
        <StatTile label="تیکت‌ها" value={toPersianDigits(data.tickets.total)} detail={`باز: ${toPersianDigits(data.tickets.open)} • بررسی: ${toPersianDigits(data.tickets.inProgress)} • بسته: ${toPersianDigits(data.tickets.closed)}`} />
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>موارد در انتظار اقدام</h2>
            <p className={styles.panelSubtitle}>درخواست‌های تسویه باز: {toPersianDigits(data.finance.pendingPayouts)} مورد به مبلغ {toman(data.finance.pendingPayoutAmountRials)} • بازگشت وجه در انتظار: {toPersianDigits(data.finance.pendingRefunds)}</p>
          </div>
          <div className={styles.actionRow}>
            <Link href="/admin/sellers/verification" className={styles.cellLink}>بررسی احراز هویت ({toPersianDigits(data.sellers.pendingVerification)})</Link>
            <Link href="/admin/products/moderation" className={styles.cellLink}>بازبینی محصولات ({toPersianDigits(data.products.pendingReview)})</Link>
            <Link href="/admin/support" className={styles.cellLink}>تیکت‌ها</Link>
          </div>
        </div>
      </div>
      <div className={styles.grid2}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}><h2 className={styles.panelTitle}>آخرین سفارش‌ها</h2><Link href="/admin/orders" className={styles.cellLink}>همه سفارش‌ها</Link></div>
          {data.recentOrders.length === 0 ? <p className={styles.panelSubtitle}>سفارشی ثبت نشده است.</p> : data.recentOrders.map((order) => (
            <Link key={order.id} href={`/admin/orders?order=${order.id}`} className={styles.listItem}>
              <div className={styles.listHead}>
                <strong className={styles.listTitle}>{order.orderNumber} — {order.buyerOrganization.name}</strong>
                <StatusBadge status={order.status.toLowerCase()} label={ORDER_LABELS[order.status] ?? order.status} />
              </div>
              <span className={styles.listMeta}>{toman(order.totalAmount)} • {formatJalaliDateTime(order.placedAt)}</span>
            </Link>
          ))}
        </div>
        <div className={styles.panel}>
          <div className={styles.panelHeader}><h2 className={styles.panelTitle}>آخرین تیکت‌ها</h2><Link href="/admin/support" className={styles.cellLink}>همه تیکت‌ها</Link></div>
          {data.recentTickets.length === 0 ? <p className={styles.panelSubtitle}>تیکتی ثبت نشده است.</p> : data.recentTickets.map((ticket) => (
            <Link key={ticket.id} href={`/admin/support?ticket=${ticket.id}`} className={styles.listItem}>
              <div className={styles.listHead}>
                <strong className={styles.listTitle}>{ticket.subject}</strong>
                <StatusBadge status={ticket.status.toLowerCase()} label={ticket.status} />
              </div>
              <span className={styles.listMeta}>{ticket.ticketNumber} • {ticket.audience === "BUYER" ? "خریدار" : "فروشنده"} • {formatJalaliDateTime(ticket.createdAt)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
