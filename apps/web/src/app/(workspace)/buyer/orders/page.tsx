"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Disclosure, EmptyState, ErrorState, Skeleton, StatusBadge } from "@/components/ui/Feedback";
import { ConfirmDialog } from "@/components/ui/Overlay";
import { PageTitle } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, ApiError } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "./orders.module.css";

interface OrderItem {
  productTitle: string;
  variantTitle: string | null;
  quantity: string;
  productUnit: string;
  lineTotalAmount: string;
}
interface SellerOrder {
  sellerOrderNumber: string;
  status: string;
  totalAmount: string;
  store: { name: string };
  items: OrderItem[];
}
interface OrderHistory {
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  createdAt: string;
}
interface BuyerOrder {
  id: string;
  orderNumber: string;
  status: string;
  currency: string;
  totalAmount: string;
  placedAt: string;
  cancelledAt: string | null;
  sellerOrders: SellerOrder[];
  statusHistory: OrderHistory[];
}

const STATUS_LABELS: Record<string, string> = {
  PENDING_CONFIRMATION: "در انتظار تأیید",
  PENDING_PAYMENT: "در انتظار پرداخت",
  PAID: "پرداخت‌شده",
  PROCESSING: "در حال آماده‌سازی",
  SHIPPED: "ارسال‌شده",
  DELIVERED: "تحویل‌شده",
  COMPLETED: "تکمیل‌شده",
  CANCELLED: "لغوشده",
  CANCELED: "لغوشده",
  REFUNDED: "بازپرداخت‌شده",
};
const CANCELLABLE = new Set(["PENDING_CONFIRMATION", "PENDING_PAYMENT"]);

export default function BuyerOrdersPage() {
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canceling, setCanceling] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BuyerOrder | null>(null);
  const { notify } = useToast();

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<BuyerOrder[]>("/buyer/orders");
      setOrders(Array.isArray(result) ? result : []);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت سفارش‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer the initial request until after the effect commits to avoid
    // triggering the react-hooks/set-state-in-effect rule via loadOrders.
    let active = true;
    const initialLoad = window.setTimeout(() => {
      if (active) void loadOrders();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(initialLoad);
    };
  }, [loadOrders]);

  async function cancelOrder(reason: string) {
    const order = cancelTarget;
    if (!order) return;
    setCanceling(order.id);
    try {
      await apiRequest(`/orders/${encodeURIComponent(order.id)}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      notify(`سفارش ${order.orderNumber} با موفقیت لغو شد.`, "success");
      setCancelTarget(null);
      await loadOrders();
    } catch (cause) {
      const message = cause instanceof ApiError ? cause.message : "لغو سفارش انجام نشد.";
      notify(message, "error");
    } finally {
      setCanceling(null);
    }
  }

  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فضای خریدار"
        title="تاریخچه سفارش‌ها"
        description="سفارش‌های ثبت‌شده سازمان شما از سرویس واقعی گنجدچی"
        action={
          <Button variant="secondary" size="sm" loading={loading} onClick={() => void loadOrders()}>
            به‌روزرسانی
          </Button>
        }
      />

      {error && (
        <ErrorState
          title="دریافت سفارش‌ها ناموفق بود"
          description={error}
          action={<Button size="sm" variant="secondary" onClick={() => void loadOrders()}>تلاش دوباره</Button>}
        />
      )}

      {loading && orders.length === 0 && !error && (
        <div className={styles.orderCard}><Skeleton lines={4} label="در حال بارگذاری سفارش‌ها..." /></div>
      )}

      {!loading && !error && orders.length === 0 && (
        <EmptyState
          title="هنوز سفارشی ثبت نشده است"
          description="پس از ثبت سفارش، جزئیات و وضعیت آن در این صفحه نمایش داده می‌شود."
        />
      )}

      {orders.map((order) => {
        const canCancel = CANCELLABLE.has(order.status);
        return (
          <article key={order.id} className={styles.orderCard}>
            <header className={styles.orderHead}>
              <div>
                <span className={styles.orderNumber}>سفارش {order.orderNumber}</span>
                <div className={styles.orderMeta}>
                  <StatusBadge status={order.status} label={STATUS_LABELS[order.status] ?? order.status} />
                  <span>ثبت‌شده در {formatJalaliDateTime(order.placedAt)}</span>
                </div>
              </div>
              <div className={styles.orderTotal}>
                <strong className={styles.totalValue}>{formatToman(Number(order.totalAmount) / 10)}</strong>
                <span className={styles.orderMeta}>{toPersianDigits(order.sellerOrders.length)} تأمین‌کننده</span>
              </div>
            </header>

            <div className={styles.sellerBlocks}>
              {order.sellerOrders.map((seller) => (
                <section key={seller.sellerOrderNumber}>
                  <div className={styles.sellerHead}>
                    <strong className={styles.sellerName}>{seller.store.name}</strong>
                    <span className={styles.sellerCode}>{seller.sellerOrderNumber}</span>
                  </div>
                  <ul className={styles.itemList}>
                    {seller.items.map((item, index) => (
                      <li key={`${seller.sellerOrderNumber}-${index}`} className={styles.itemRow}>
                        <span className={styles.itemName}>
                          {item.productTitle}
                          {item.variantTitle ? ` · ${item.variantTitle}` : ""}
                        </span>
                        <span className={styles.itemDetail}>
                          {toPersianDigits(item.quantity)} {item.productUnit} · {formatToman(Number(item.lineTotalAmount) / 10)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            <footer className={styles.orderFoot}>
              <div>
                {order.cancelledAt && <p className={styles.cancelledNote}>زمان لغو: {formatJalaliDateTime(order.cancelledAt)}</p>}
                {order.statusHistory.length > 0 ? (
                  <Disclosure summary={`روند تغییر وضعیت (${toPersianDigits(order.statusHistory.length)})`}>
                    <ul className={styles.historyList}>
                      {order.statusHistory.map((event, index) => (
                        <li key={`${event.createdAt}-${index}`}>
                          {STATUS_LABELS[event.toStatus] ?? event.toStatus} · {formatJalaliDateTime(event.createdAt)}
                          {event.reason ? ` — ${event.reason}` : ""}
                        </li>
                      ))}
                    </ul>
                  </Disclosure>
                ) : (
                  <span className={styles.orderMeta}>تاکنون تغییر وضعیتی ثبت نشده است.</span>
                )}
              </div>
              {canCancel && (
                <Button variant="danger" size="sm" loading={canceling === order.id} onClick={() => setCancelTarget(order)}>
                  لغو سفارش
                </Button>
              )}
            </footer>
          </article>
        );
      })}

      <ConfirmDialog
        open={cancelTarget !== null}
        title={`لغو سفارش ${cancelTarget?.orderNumber ?? ""}`}
        description="لغو سفارش قابل بازگشت نیست. دلیل لغو برای ثبت در تاریخچه وضعیت ذخیره می‌شود."
        confirmLabel="تأیید لغو"
        destructive
        loading={canceling !== null}
        reasonField={{
          label: "دلیل لغو",
          placeholder: "مثلاً تغییر برنامه خرید سازمان",
          minLength: 1,
          maxLength: 500,
        }}
        onConfirm={(reason) => void cancelOrder(reason)}
        onClose={() => { if (!canceling) setCancelTarget(null); }}
      />
    </main>
  );
}
