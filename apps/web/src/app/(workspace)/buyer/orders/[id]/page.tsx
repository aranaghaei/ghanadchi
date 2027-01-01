"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type OrderDetail = {
  id: string; orderNumber: string; invoiceNumber: string; status: string; currency: string;
  subtotalAmount: string; discountAmount: string; shippingAmount: string; taxAmount: string; totalAmount: string;
  customerNote: string | null; placedAt: string; confirmedAt: string | null; cancelledAt: string | null;
  shippingAddressSnapshot: { title?: string; recipient?: string; phone?: string; province?: string; city?: string; addressLine?: string; postalCode?: string } | null;
  statusHistory: Array<{ fromStatus: string | null; toStatus: string; reason: string | null; note: string | null; createdAt: string }>;
  paymentIntent: { id: string; status: string; amountRials: string; succeededAt: string | null; attempts: Array<{ status: string; provider: string; providerReferenceId: string | null; failureCode: string | null; createdAt: string }> } | null;
  sellerOrders: Array<{
    id: string; sellerOrderNumber: string; status: string; totalAmount: string;
    store: { name: string; supportPhone?: string | null; supportEmail?: string | null };
    items: Array<{ productTitle: string; variantTitle: string | null; quantity: string; productUnit: string; unitPrice: string; lineTotalAmount: string }>;
    statusHistory: Array<{ fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }>;
    shipments: Array<{ id: string; status: string; carrierName: string | null; carrierService: string | null; trackingCode: string | null; shippedAt: string | null; deliveredAt: string | null; events: Array<{ status: string; location: string | null; note: string | null; occurredAt: string }> }>;
  }>;
};

const ORDER_LABELS: Record<string, string> = { PENDING_CONFIRMATION: "در انتظار تأیید", CONFIRMED: "تأیید شده", PROCESSING: "در حال پردازش", READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده", IN_TRANSIT: "در مسیر", DELIVERED: "تحویل شده", COMPLETED: "تکمیل شده", CANCELLED: "لغو شده", REJECTED: "ردشده" };
const PAY_LABELS: Record<string, string> = { SUCCEEDED: "موفق", FAILED: "ناموفق", PENDING: "در انتظار", PROCESSING: "در حال پردازش", REQUIRES_RECONCILIATION: "نیازمند تطبیق", CANCELLED: "لغو شده" };
const SHIP_LABELS: Record<string, string> = { PREPARING: "آماده‌سازی", READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده", IN_TRANSIT: "در مسیر", DELIVERED: "تحویل شده", RETURNED: "برگشتی", FAILED: "ناموفق" };
function toman(v: string | undefined) { if (!v) return "—"; try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function BuyerOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const orderId = params?.id;
  const load = useCallback(async () => {
    if (!orderId) return;
    setError(null);
    try {
      setOrder(await apiRequest<OrderDetail>(`/buyer/orders/${orderId}`));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت سفارش ناموفق بود.");
    }
  }, [orderId]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void load();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [load]);

  async function cancelOrder() {
    if (!order || reason.trim().length < 3) { setError("دلیل لغو را وارد کنید."); return; }
    setBusy(true);
    try {
      await apiRequest(`/orders/${order.id}/cancel`, { method: "POST", body: JSON.stringify({ reason: reason.trim() }) });
      setNotice("سفارش لغو شد.");
      setReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "لغو سفارش ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) return <Alert tone="danger">{error}</Alert>;
  if (!order) return <LoadingState label="در حال دریافت جزئیات سفارش..." />;

  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="فضای خریدار · جزئیات سفارش"
        title={`سفارش ${order.orderNumber}`}
        description={`ثبت‌شده در ${formatJalaliDateTime(order.placedAt)} • فاکتور: ${order.invoiceNumber}`}
        action={<Link href="/buyer/invoices" className={styles.cellLink}>مشاهده فاکتور</Link>}
      />
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>وضعیت سفارش و پرداخت</h2>
          <StatusBadge status={order.status.toLowerCase()} label={ORDER_LABELS[order.status] ?? order.status} />
        </div>
        <div className={styles.detailList}>
          <div className={styles.detailRow}><span className={styles.detailLabel}>مبلغ کل</span><span>{toman(order.totalAmount)}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>جمع کالاها</span><span>{toman(order.subtotalAmount)}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>تخفیف</span><span>{toman(order.discountAmount)}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>ارسال</span><span>{toman(order.shippingAmount)}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>مالیات</span><span>{toman(order.taxAmount)}</span></div>
          <div className={styles.detailRow}><span className={styles.detailLabel}>وضعیت پرداخت</span><StatusBadge status={(order.paymentIntent?.status ?? "UNPAID").toLowerCase()} label={PAY_LABELS[order.paymentIntent?.status ?? "UNPAID"] ?? order.paymentIntent?.status ?? "پرداخت‌نشده"} /></div>
          {order.paymentIntent?.attempts[0] && <div className={styles.detailRow}><span className={styles.detailLabel}>کد پیگیری پرداخت</span><span dir="ltr">{order.paymentIntent.attempts[0].providerReferenceId ?? order.paymentIntent.attempts[0].failureCode ?? "—"}</span></div>}
          {order.paymentIntent?.succeededAt && <div className={styles.detailRow}><span className={styles.detailLabel}>زمان پرداخت</span><span>{formatJalaliDateTime(order.paymentIntent.succeededAt)}</span></div>}
        </div>
        {order.status === "PENDING_CONFIRMATION" && (
          <div className={styles.actionRow}>
            <input className={styles.cellLink} style={{ border: "1px solid var(--border)", padding: "0.4rem 0.6rem", borderRadius: "6px" }} placeholder="دلیل لغو سفارش" value={reason} onChange={(event) => setReason(event.target.value)} />
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void cancelOrder()}>لغو سفارش</Button>
          </div>
        )}
      </div>

      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>نشانی ارسال</h2></div>
        {order.shippingAddressSnapshot ? (
          <p className={styles.panelSubtitle}>
            {order.shippingAddressSnapshot.province} {order.shippingAddressSnapshot.city} — {order.shippingAddressSnapshot.addressLine}
            {order.shippingAddressSnapshot.recipient ? ` • گیرنده: ${order.shippingAddressSnapshot.recipient}` : ""}
            {order.shippingAddressSnapshot.phone ? ` • ${order.shippingAddressSnapshot.phone}` : ""}
          </p>
        ) : <p className={styles.panelSubtitle}>نشانی ثبت نشده است.</p>}
      </div>

      {order.sellerOrders.map((sellerOrder) => (
        <div key={sellerOrder.id} className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>فروشنده: {sellerOrder.store.name}</h2>
              <p className={styles.panelSubtitle}>شماره فروشنده: {sellerOrder.sellerOrderNumber}</p>
            </div>
            <StatusBadge status={sellerOrder.status.toLowerCase()} label={ORDER_LABELS[sellerOrder.status] ?? sellerOrder.status} />
          </div>
          <div className={styles.detailList}>
            {sellerOrder.items.map((item, index) => (
              <div key={`${sellerOrder.id}-${index}`} className={styles.detailRow}>
                <span>{item.productTitle}{item.variantTitle ? ` (${item.variantTitle})` : ""}</span>
                <span>{toPersianDigits(item.quantity)} {item.productUnit}</span>
                <span>{toman(item.unitPrice)}</span>
                <span>{toman(item.lineTotalAmount)}</span>
              </div>
            ))}
          </div>
          <h3 className={styles.panelTitle} style={{ marginTop: "var(--space-4)" }}>وضعیت ارسال و رهگیری</h3>
          {sellerOrder.shipments.length === 0 ? <p className={styles.panelSubtitle}>هنوز مرسوله‌ای ثبت نشده است.</p> : sellerOrder.shipments.map((shipment) => (
            <div key={shipment.id} className={styles.listItem}>
              <div className={styles.listHead}>
                <strong className={styles.listTitle}>مرسوله {SHIP_LABELS[shipment.status] ?? shipment.status}</strong>
                <StatusBadge status={shipment.status.toLowerCase()} label={SHIP_LABELS[shipment.status] ?? shipment.status} />
              </div>
              <span className={styles.listMeta}>
                {shipment.carrierName ? `حمل‌کننده: ${shipment.carrierName}` : "حمل‌کننده نامشخص"}{shipment.carrierService ? ` (${shipment.carrierService})` : ""}
                {shipment.trackingCode ? ` • کد رهگیری: ${shipment.trackingCode}` : " • کد رهگیری ثبت نشده"}
              </span>
              {shipment.events.map((event, idx) => (
                <p key={`${shipment.id}-${idx}`} className={styles.listDescription}>
                  {formatJalaliDateTime(event.occurredAt)} — {SHIP_LABELS[event.status] ?? event.status}{event.location ? ` (${event.location})` : ""}{event.note ? `: ${event.note}` : ""}
                </p>
              ))}
            </div>
          ))}
        </div>
      ))}

      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>تاریخچه وضعیت سفارش</h2></div>
        <div className={styles.detailList}>
          {order.statusHistory.map((row, index) => (
            <div key={index} className={styles.detailRow}>
              <span>{formatJalaliDateTime(row.createdAt)}</span>
              <span>{row.fromStatus ? `${ORDER_LABELS[row.fromStatus] ?? row.fromStatus} ← ` : ""}{ORDER_LABELS[row.toStatus] ?? row.toStatus}</span>
              <span>{row.reason ?? row.note ?? ""}</span>
            </div>
          ))}
        </div>
        <div className={styles.actionRow}>
          <Link href="/buyer/support" className={styles.cellLink}>ثبت تیکت برای این سفارش</Link>
        </div>
      </div>
    </div>
  );
}
