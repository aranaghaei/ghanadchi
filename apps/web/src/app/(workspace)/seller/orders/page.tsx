"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, Skeleton, StatusBadge } from "@/components/ui/Feedback";
import { ConfirmDialog } from "@/components/ui/Overlay";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, ApiError } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "./seller-orders.module.css";

interface SellerOrderItem {
  productTitle: string;
  variantTitle: string | null;
  quantity: string;
  productUnit: string;
  lineTotalAmount: string;
}
interface SellerOrder {
  id: string;
  sellerOrderNumber: string;
  status: string;
  currency: string;
  totalAmount: string;
  createdAt: string;
  sellerNote: string | null;
  order: { orderNumber: string; placedAt: string; customerNote: string | null; shippingAddressSnapshot: unknown; buyerOrganization: { name: string } };
  items: SellerOrderItem[];
  statusHistory: Array<{ fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }>;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING_CONFIRMATION: "در انتظار تأیید فروشنده", CONFIRMED: "تأیید شده", PROCESSING: "در حال آماده‌سازی",
  READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده", DELIVERED: "تحویل شده", COMPLETED: "تکمیل شده",
  CANCELLED: "لغو شده", REJECTED: "رد شده",
};
const NEXT_STATUS: Record<string, { value: string; label: string; destructive?: boolean }[]> = {
  // Reject is hidden until the API can atomically release this seller order's stock reservations.
  PENDING_CONFIRMATION: [{ value: "CONFIRMED", label: "تأیید سفارش" }],
  CONFIRMED: [{ value: "PROCESSING", label: "شروع آماده‌سازی" }],
  PROCESSING: [{ value: "READY_TO_SHIP", label: "آماده ارسال" }],
  READY_TO_SHIP: [{ value: "SHIPPED", label: "ثبت ارسال" }],
  SHIPPED: [{ value: "DELIVERED", label: "تأیید تحویل" }],
  DELIVERED: [{ value: "COMPLETED", label: "تکمیل سفارش" }],
};

interface PendingAction {
  order: SellerOrder;
  value: string;
  label: string;
  destructive: boolean;
}

export default function SellerOrdersPage() {
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const { notify } = useToast();

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      const data = await apiRequest<SellerOrder[]>("/seller/orders");
      setOrders(Array.isArray(data) ? data : []);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت سفارش‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadOrders(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOrders]);

  async function changeStatus(reason: string) {
    if (!pending) return;
    setBusyId(pending.order.id);
    try {
      await apiRequest(`/seller/orders/${pending.order.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: pending.value, reason }),
      });
      notify(`وضعیت سفارش ${pending.order.sellerOrderNumber} به «${STATUS_LABELS[pending.value]}» تغییر کرد.`, "success");
      setPending(null);
      await loadOrders();
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "تغییر وضعیت سفارش ناموفق بود.", "error");
    } finally {
      setBusyId(null);
    }
  }

  const metrics = [
    { title: "کل سفارش‌ها", count: orders.length },
    { title: "در انتظار تأیید", count: orders.filter((o) => o.status === "PENDING_CONFIRMATION").length },
    { title: "در حال آماده‌سازی", count: orders.filter((o) => ["CONFIRMED", "PROCESSING"].includes(o.status)).length },
    { title: "در مسیر ارسال", count: orders.filter((o) => ["READY_TO_SHIP", "SHIPPED"].includes(o.status)).length },
  ];

  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فضای تأمین‌کننده · فروش"
        title="سفارش‌های دریافتی"
        description="سفارش‌های ثبت‌شده برای فروشگاه شما و روند تأیید، آماده‌سازی و ارسال."
        action={
          <Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void loadOrders(); }}>
            به‌روزرسانی
          </Button>
        }
      />

      <section className={styles.summary} aria-label="خلاصه وضعیت سفارش‌ها">
        {metrics.map((metric) => (
          <StatTile key={metric.title} label={metric.title} value={toPersianDigits(metric.count)} />
        ))}
      </section>

      {error && (
        <Alert tone="danger" title="بارگذاری سفارش‌ها ناموفق بود">
          {error}
        </Alert>
      )}

      {loading && orders.length === 0 && !error && (
        <div className={styles.orderCard}><Skeleton lines={4} label="در حال دریافت سفارش‌ها..." /></div>
      )}

      {!loading && !error && orders.length === 0 && (
        <EmptyState
          title="سفارشی ثبت نشده است"
          description="با ثبت سفارش توسط خریداران، فهرست در این صفحه نمایش داده می‌شود."
        />
      )}

      {orders.map((order) => (
        <article key={order.id} className={styles.orderCard}>
          <header className={styles.orderHead}>
            <div>
              <span className={styles.orderNumber}>{order.sellerOrderNumber}</span>
              <p className={styles.orderMeta}>سفارش کل: {order.order.orderNumber} · {formatJalaliDateTime(order.createdAt)}</p>
            </div>
            <div className={styles.orderTotal}>
              <StatusBadge status={order.status} label={STATUS_LABELS[order.status] ?? order.status} />
              <strong className={styles.totalValue}>{formatToman(Number(order.totalAmount))}</strong>
            </div>
          </header>

          <div className={styles.orderFacts}>
            <span>خریدار: <strong>{order.order.buyerOrganization.name}</strong></span>
            {order.sellerNote && <span>یادداشت فروشنده: {order.sellerNote}</span>}
          </div>

          {order.order.customerNote && <p className={styles.customerNote}>یادداشت خریدار: {order.order.customerNote}</p>}

          <div className={styles.tableWrap}>
            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th scope="col">کالا</th>
                  <th scope="col" className={styles.numeric}>مقدار</th>
                  <th scope="col" className={styles.numeric}>جمع ردیف</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, index) => (
                  <tr key={`${item.productTitle}-${index}`}>
                    <td>{item.productTitle}{item.variantTitle ? ` · ${item.variantTitle}` : ""}</td>
                    <td className={styles.numeric}>{toPersianDigits(item.quantity)} {item.productUnit}</td>
                    <td className={styles.numeric}>{formatToman(Number(item.lineTotalAmount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className={styles.orderFoot}>
            {order.statusHistory.length > 0 ? (
              <span className={styles.historyNote}>
                آخرین رویداد: {STATUS_LABELS[order.statusHistory[0].toStatus] ?? order.statusHistory[0].toStatus}
                {order.statusHistory[0].reason ? ` · ${order.statusHistory[0].reason}` : ""}
                {" · "}{formatJalaliDateTime(order.statusHistory[0].createdAt)}
              </span>
            ) : <span className={styles.historyNote}>تاکنون رویداد وضعیتی ثبت نشده است.</span>}
            <div className={styles.actions}>
              {(NEXT_STATUS[order.status] ?? []).map((action) => (
                <Button
                  key={action.value}
                  size="sm"
                  variant={action.destructive ? "danger" : "seller"}
                  loading={busyId === order.id}
                  onClick={() => setPending({ order, ...action, destructive: Boolean(action.destructive) })}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          </footer>
        </article>
      ))}

      <ConfirmDialog
        open={pending !== null}
        title={`${pending?.label ?? ""} · ${pending?.order.sellerOrderNumber ?? ""}`}
        description="این تغییر وضعیت در تاریخچۀ سفارش ثبت می‌شود. می‌توانید یادداشت اختیاری نیز ثبت نمایید."
        confirmLabel={pending?.label ?? "تأیید"}
        destructive={pending?.destructive}
        loading={busyId !== null}
        reasonField={{
          label: "یادداشت اختیاری",
          placeholder: "توضیحی درباره این تغییر وضعیت (اختیاری)",
          minLength: 0,
          maxLength: 500,
        }}
        onConfirm={(reason) => void changeStatus(reason)}
        onClose={() => { if (!busyId) setPending(null); }}
      />
    </main>
  );
}
