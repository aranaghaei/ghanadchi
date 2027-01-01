"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input } from "@/components/ui/Form";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api/client";
import { listSellerShipments, updateSellerShipmentStatus, type SellerShipment } from "@/lib/api/seller";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format/persian";
import styles from "../_components/seller.module.css";

const SHIPMENT_STATUS: Record<string, string> = {
  PREPARING: "در حال آماده‌سازی", READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده",
  IN_TRANSIT: "در حال حمل", DELIVERED: "تحویل شده", RETURNED: "برگشت خورده", FAILED: "ناموفق",
};
const NEXT_STATUS: Record<string, string[]> = {
  PREPARING: ["READY_TO_SHIP", "SHIPPED"],
  READY_TO_SHIP: ["SHIPPED"],
  SHIPPED: ["IN_TRANSIT", "DELIVERED", "RETURNED", "FAILED"],
  IN_TRANSIT: ["DELIVERED", "RETURNED", "FAILED"],
  DELIVERED: [],
  RETURNED: [],
  FAILED: [],
};

export default function SellerShippingPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<SellerShipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError(null);
    try { setItems(await listSellerShipments()); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "خطا در دریافت مرسوله‌ها."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const update = async (shipment: SellerShipment, status: string) => {
    if (status === "SHIPPED" && !(trackingDrafts[shipment.id] ?? shipment.trackingCode ?? "").trim()) {
      return notify("برای ثبت ارسال، کد رهگیری را وارد کنید.", "error");
    }
    setBusyId(shipment.id);
    try {
      const trackingCode = (trackingDrafts[shipment.id] ?? "").trim();
      const note = (noteDrafts[shipment.id] ?? "").trim();
      await updateSellerShipmentStatus(shipment.id, {
        status,
        ...(trackingCode ? { trackingCode } : {}),
        ...(note ? { note } : {}),
      });
      notify(`وضعیت مرسوله به «${SHIPMENT_STATUS[status] ?? status}» تغییر کرد.`, "success");
      setTrackingDrafts((current) => ({ ...current, [shipment.id]: "" }));
      setNoteDrafts((current) => ({ ...current, [shipment.id]: "" }));
      await load();
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "به‌روزرسانی مرسوله ناموفق بود.", "error");
    } finally { setBusyId(null); }
  };

  const activeCount = items.filter((s) => ["PREPARING", "READY_TO_SHIP", "SHIPPED", "IN_TRANSIT"].includes(s.status)).length;

  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فروشنده · ارسال"
        title="مرسوله‌ها و رهگیری"
        description="مرسوله‌های واقعی فروشگاه شما از API؛ آماده‌سازی، ثبت ارسال و ثبت کد رهگیری."
        action={<Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void load(); }}>بازخوانی</Button>}
      />

      <section className={styles.grid}>
        <StatTile label="کل مرسوله‌ها" value={toPersianDigits(items.length)} />
        <StatTile label="در جریان" value={toPersianDigits(activeCount)} detail="آماده‌سازی تا تحویل" />
        <StatTile label="تحویل‌شده" value={toPersianDigits(items.filter((s) => s.status === "DELIVERED").length)} />
      </section>

      {error && <Alert tone="danger" title="خطا">{error}</Alert>}
      {loading && items.length === 0 && !error && <LoadingState label="در حال دریافت مرسوله‌ها…" />}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="مرسوله‌ای ثبت نشده است"
          description="از صفحه سفارش‌ها و جزئیات سفارش، برای سفارش‌های تأییدشده یا در حال آماده‌سازی مرسوله ایجاد کنید."
        />
      )}

      {items.map((shipment) => (
        <article key={shipment.id} className={styles.card}>
          <div className={styles.cardHead}>
            <div>
              <strong>{shipment.sellerOrder?.sellerOrderNumber ?? shipment.sellerOrderId}</strong>
              <span className={styles.meta}> · سفارش کل: {shipment.sellerOrder?.order?.orderNumber ?? "—"} · ثبت: {formatJalaliDateTime(shipment.createdAt)}</span>
            </div>
            <StatusBadge status={shipment.status} label={SHIPMENT_STATUS[shipment.status] ?? shipment.status} />
          </div>

          <div className={styles.row}>
            <span className={styles.meta}>حامل: <strong>{shipment.carrierName || "—"}</strong></span>
            <span className={styles.meta}>کد رهگیری: <strong>{shipment.trackingCode || "—"}</strong></span>
            <span className={styles.meta}>تعداد بسته: <strong>{toPersianDigits(shipment.packageCount)}</strong></span>
            {shipment.shippedAt && <span className={styles.meta}>زمان ارسال: {formatJalaliDateTime(shipment.shippedAt)}</span>}
            {shipment.deliveredAt && <span className={styles.meta}>زمان تحویل: {formatJalaliDateTime(shipment.deliveredAt)}</span>}
          </div>

          {(NEXT_STATUS[shipment.status] ?? []).length > 0 && (
            <div className={styles.modalBody}>
              <div className={styles.grid}>
                <Field label="کد رهگیری" htmlFor={`tracking-${shipment.id}`}>
                  <Input
                    id={`tracking-${shipment.id}`}
                    value={trackingDrafts[shipment.id] ?? ""}
                    onChange={(e) => setTrackingDrafts((current) => ({ ...current, [shipment.id]: e.target.value }))}
                    placeholder={shipment.trackingCode || "مثلاً کد رهگیری پستی"}
                  />
                </Field>
                <Field label="یادداشت وضعیت (اختیاری)" htmlFor={`note-${shipment.id}`}>
                  <Input
                    id={`note-${shipment.id}`}
                    value={noteDrafts[shipment.id] ?? ""}
                    onChange={(e) => setNoteDrafts((current) => ({ ...current, [shipment.id]: e.target.value }))}
                    placeholder="توضیح کوتاه رویداد"
                  />
                </Field>
              </div>
              <div className={styles.row}>
                {(NEXT_STATUS[shipment.status] ?? []).map((next) => (
                  <Button
                    key={next}
                    size="sm"
                    variant={["RETURNED", "FAILED"].includes(next) ? "danger" : "secondary"}
                    loading={busyId === shipment.id}
                    onClick={() => void update(shipment, next)}
                  >
                    {SHIPMENT_STATUS[next] ?? next}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {shipment.events.length > 0 && (
            <details>
              <summary>تاریخچه رهگیری ({toPersianDigits(shipment.events.length)})</summary>
              <ul style={{ display: "grid", gap: 4, marginBlockStart: "var(--space-2)", fontSize: "var(--text-sm)" }}>
                {shipment.events.map((event) => (
                  <li key={event.id}>
                    {SHIPMENT_STATUS[event.status] ?? event.status} — {formatJalaliDateTime(event.occurredAt)}
                    {event.note ? ` — ${event.note}` : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </article>
      ))}
    </main>
  );
}
