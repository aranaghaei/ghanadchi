"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import { listNotifications, type NotificationItem, type TicketSummary } from "@/lib/api/panel";
import styles from "@/components/workspace/workspace.module.css";

type Profile = { stats: { unreadNotifications: number; orders: number; addresses: number; openTickets: number }; organization: { name: string } };
type Order = { id: string; orderNumber: string; status: string; totalAmount: string; placedAt: string; sellerOrders: Array<{ store: { name: string } }> };
const ORDER_LABELS: Record<string, string> = { PENDING_CONFIRMATION: "در انتظار تأیید", CONFIRMED: "تأیید شده", PROCESSING: "در حال پردازش", SHIPPED: "ارسال شده", DELIVERED: "تحویل شده", COMPLETED: "تکمیل شده", CANCELLED: "لغو شده", REJECTED: "ردشده" };
function toman(v: string) { try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function BuyerDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<Profile>("/buyer/profile"),
      apiRequest<{ items: Order[] }>("/buyer/orders?pageSize=5"),
      apiRequest<TicketSummary[]>("/buyer/support/tickets"),
      listNotifications(),
    ])
      .then(([p, o, t, n]) => {
        if (!active) return;
        setProfile(p);
        setOrders(o.items ?? []);
        setTickets(Array.isArray(t) ? t.slice(0, 5) : []);
        setNotifications(n.items.slice(0, 5));
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت داشبورد ناموفق بود."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) return <LoadingState label="در حال دریافت داشبورد..." />;
  if (error) return <Alert tone="danger">{error}</Alert>;

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="فضای خریدار · نمای کلی" title={`داشبورد خریدار${profile ? ` — ${profile.organization.name}` : ""}`} description="خلاصه سفارش‌ها، پرداخت‌ها، پشتیبانی و اعلان‌های واقعی حساب شما." action={<Link href="/products" className={styles.cellLink}>جست‌وجوی کالا</Link>} />
      <div className={styles.metrics}>
        <StatTile label="سفارش‌ها" value={toPersianDigits(profile?.stats.orders ?? 0)} />
        <StatTile label="نشانی‌ها" value={toPersianDigits(profile?.stats.addresses ?? 0)} />
        <StatTile label="تیکت‌های باز" value={toPersianDigits(profile?.stats.openTickets ?? 0)} />
        <StatTile label="اعلان‌های خوانده‌نشده" value={toPersianDigits(profile?.stats.unreadNotifications ?? 0)} />
      </div>
      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>آخرین سفارش‌ها</h2><Link href="/buyer/orders" className={styles.cellLink}>همه سفارش‌ها</Link></div>
        {orders.length === 0 ? <p className={styles.panelSubtitle}>هنوز سفارشی ثبت نشده است.</p> : (
          <div className={styles.detailList}>
            {orders.map((order) => (
              <div key={order.id} className={styles.detailRow}>
                <Link href={`/buyer/orders/${order.id}`} className={styles.cellLink}>{order.orderNumber}</Link>
                <span>{order.sellerOrders[0]?.store.name ?? "—"}</span>
                <span>{formatJalaliDateTime(order.placedAt)}</span>
                <StatusBadge status={order.status.toLowerCase()} label={ORDER_LABELS[order.status] ?? order.status} />
                <span>{toman(order.totalAmount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className={styles.grid2}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}><h2 className={styles.panelTitle}>اعلان‌های اخیر</h2><Link href="/buyer/notifications" className={styles.cellLink}>همه اعلان‌ها</Link></div>
          {notifications.length === 0 ? <p className={styles.panelSubtitle}>اعلانی وجود ندارد.</p> : notifications.map((item) => (
            <div key={item.id} className={styles.listItem}>
              <strong className={styles.listTitle}>{item.title}</strong>
              {item.body && <p className={styles.listDescription}>{item.body}</p>}
              <span className={styles.listMeta}>{formatJalaliDateTime(item.createdAt)}</span>
            </div>
          ))}
        </div>
        <div className={styles.panel}>
          <div className={styles.panelHeader}><h2 className={styles.panelTitle}>تیکت‌های اخیر</h2><Link href="/buyer/support" className={styles.cellLink}>پشتیبانی</Link></div>
          {tickets.length === 0 ? <p className={styles.panelSubtitle}>تیکتی وجود ندارد.</p> : tickets.map((ticket) => (
            <Link key={ticket.id} href={`/buyer/support?ticket=${ticket.id}`} className={styles.listItem}>
              <strong className={styles.listTitle}>{ticket.subject}</strong>
              <span className={styles.listMeta}>{ticket.ticketNumber} • {formatJalaliDateTime(ticket.updatedAt)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
