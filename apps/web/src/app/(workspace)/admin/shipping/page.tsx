"use client";

import { useEffect, useState } from "react";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type Shipment = {
  id: string; status: string; carrierName: string | null; carrierService: string | null; trackingCode: string | null; packageCount: number;
  shippedAt: string | null; deliveredAt: string | null; createdAt: string;
  sellerOrder: { sellerOrderNumber: string; store: { name: string }; order: { orderNumber: string } };
  events: Array<{ status: string; location: string | null; note: string | null; occurredAt: string }>;
};
const SHIP_LABELS: Record<string, string> = { PREPARING: "آماده‌سازی", READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده", IN_TRANSIT: "در مسیر", DELIVERED: "تحویل شده", RETURNED: "برگشتی", FAILED: "ناموفق" };

export default function AdminShippingPage() {
  const [items, setItems] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<Shipment[]>("/admin/shipments")
      .then((result) => { if (active) setItems(Array.isArray(result) ? result : []); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت مرسوله‌ها ناموفق بود."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · حمل‌ونقل" title="نظارت مرسوله‌ها" description="فهرست مرسوله‌های ثبت‌شده فروشندگان، وضعیت ارسال و کدهای رهگیری." />
      {error && <Alert tone="danger">{error}</Alert>}
      {loading && <LoadingState label="در حال دریافت مرسوله‌ها..." />}
      {!loading && items.length === 0 && <Alert tone="info">هنوز مرسوله‌ای ثبت نشده است.</Alert>}
      {items.map((shipment) => (
        <div key={shipment.id} className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>{shipment.sellerOrder.order.orderNumber} — {shipment.sellerOrder.store.name}</h2>
              <p className={styles.panelSubtitle}>سفارش فروشنده: {shipment.sellerOrder.sellerOrderNumber} • ثبت: {formatJalaliDateTime(shipment.createdAt)}</p>
            </div>
            <StatusBadge status={shipment.status.toLowerCase()} label={SHIP_LABELS[shipment.status] ?? shipment.status} />
          </div>
          <span className={styles.listMeta}>
            حمل‌کننده: {shipment.carrierName ?? "—"}{shipment.carrierService ? ` (${shipment.carrierService})` : ""} • کد رهگیری: {shipment.trackingCode ?? "ثبت نشده"} • تعداد بسته: {shipment.packageCount}
            {shipment.shippedAt ? ` • ارسال: ${formatJalaliDateTime(shipment.shippedAt)}` : ""}{shipment.deliveredAt ? ` • تحویل: ${formatJalaliDateTime(shipment.deliveredAt)}` : ""}
          </span>
          {shipment.events.map((event, index) => (
            <span key={index} className={styles.listMeta}>{formatJalaliDateTime(event.occurredAt)} — {SHIP_LABELS[event.status] ?? event.status}{event.location ? ` (${event.location})` : ""}{event.note ? `: ${event.note}` : ""}</span>
          ))}
        </div>
      ))}
    </div>
  );
}
