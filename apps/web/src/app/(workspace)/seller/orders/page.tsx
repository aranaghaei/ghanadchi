"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, LoadingState } from "@/components/ui/Feedback";
import { Field, Input, Textarea } from "@/components/ui/Form";
import { ConfirmDialog, Modal } from "@/components/ui/Overlay";
import { Alert, PageTitle, StatTile } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api/client";
import {
  createSellerShipment, getSellerOrder, listSellerOrders, updateSellerOrderStatus, updateSellerShipmentStatus,
  type SellerOrderDetail, type SellerOrderRow,
} from "@/lib/api/seller";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import ws from "@/components/workspace/workspace.module.css";
import styles from "../_components/seller.module.css";

const ORDER_STATUS: Record<string, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" }> = {
  PENDING_CONFIRMATION: { label: "در انتظار تأیید فروشنده", tone: "warning" },
  CONFIRMED: { label: "تأیید شده", tone: "info" },
  PROCESSING: { label: "در حال آماده‌سازی", tone: "info" },
  READY_TO_SHIP: { label: "آماده ارسال", tone: "info" },
  SHIPPED: { label: "ارسال شده", tone: "info" },
  DELIVERED: { label: "تحویل شده", tone: "success" },
  COMPLETED: { label: "تکمیل شده", tone: "success" },
  CANCELLED: { label: "لغو شده", tone: "danger" },
  REJECTED: { label: "رد شده", tone: "danger" },
};
const SHIPMENT_STATUS: Record<string, string> = {
  PREPARING: "در حال آماده‌سازی", READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده",
  IN_TRANSIT: "در حال حمل", DELIVERED: "تحویل شده", RETURNED: "برگشت خورده", FAILED: "ناموفق",
};
const NEXT_STATUS: Record<string, Array<{ value: string; label: string; destructive?: boolean }>> = {
  PENDING_CONFIRMATION: [
    { value: "CONFIRMED", label: "تأیید سفارش" },
    { value: "REJECTED", label: "رد سفارش", destructive: true },
  ],
  CONFIRMED: [
    { value: "PROCESSING", label: "شروع آماده‌سازی" },
    { value: "CANCELLED", label: "لغو سفارش", destructive: true },
  ],
  PROCESSING: [
    { value: "READY_TO_SHIP", label: "آماده ارسال" },
    { value: "CANCELLED", label: "لغو سفارش", destructive: true },
  ],
  READY_TO_SHIP: [{ value: "SHIPPED", label: "ثبت ارسال" }],
  SHIPPED: [{ value: "DELIVERED", label: "تأیید تحویل" }],
  DELIVERED: [{ value: "COMPLETED", label: "تکمیل سفارش" }],
};

function rialToToman(value: string | null | undefined): number {
  if (!value) return 0;
  try { return Number(BigInt(value) / 10n); } catch { return 0; }
}

interface PendingAction { order: SellerOrderRow; value: string; label: string; destructive: boolean }

export default function SellerOrdersPage() {
  const [orders, setOrders] = useState<SellerOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const { notify } = useToast();

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      const data = await listSellerOrders();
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

  const changeStatus = async (reason: string) => {
    if (!pending) return;
    setBusyId(pending.order.id);
    try {
      await updateSellerOrderStatus(pending.order.id, pending.value, reason);
      notify(`وضعیت سفارش ${pending.order.sellerOrderNumber} به «${ORDER_STATUS[pending.value]?.label ?? pending.value}» تغییر کرد.`, "success");
      setPending(null);
      await loadOrders();
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "تغییر وضعیت سفارش ناموفق بود.", "error");
    } finally { setBusyId(null); }
  };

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
        description="سفارش‌های ثبت‌شده برای فروشگاه شما از دیتابیس واقعی؛ تأیید یا رد، آماده‌سازی، ثبت ارسال و کد رهگیری."
        action={<Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void loadOrders(); }}>به‌روزرسانی</Button>}
      />

      <section className={styles.grid} aria-label="خلاصه وضعیت سفارش‌ها">
        {metrics.map((metric) => <StatTile key={metric.title} label={metric.title} value={toPersianDigits(metric.count)} />)}
      </section>

      {error && <Alert tone="danger" title="بارگذاری سفارش‌ها ناموفق بود">{error}</Alert>}
      {loading && orders.length === 0 && !error && <LoadingState label="در حال دریافت سفارش‌ها…" />}
      {!loading && !error && orders.length === 0 && (
        <EmptyState title="سفارشی ثبت نشده است" description="با ثبت سفارش توسط خریداران، فهرست در این صفحه نمایش داده می‌شود." />
      )}

      {orders.map((order) => {
        const status = ORDER_STATUS[order.status] ?? { label: order.status, tone: "neutral" as const };
        return (
          <article key={order.id} className={styles.card}>
            <div className={styles.cardHead}>
              <div style={{ display: "grid", gap: 4 }}>
                <strong style={{ fontSize: "var(--text-lg)" }}>{order.sellerOrderNumber}</strong>
                <span className={styles.meta}>سفارش کل: {order.order.orderNumber} · {formatJalaliDateTime(order.createdAt)} · خریدار: {order.order.buyerOrganization.name}</span>
              </div>
              <div style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                <Badge tone={status.tone}>{status.label}</Badge>
                <strong>{formatToman(rialToToman(order.totalAmount))}</strong>
              </div>
            </div>

            {order.order.customerNote && <p className={styles.meta}>یادداشت خریدار: {order.order.customerNote}</p>}

            <div className={styles.tableWrap}>
              <table className={styles.table} style={{ minWidth: "28rem" }}>
                <thead><tr><th scope="col">کالا</th><th scope="col" className={styles.numeric}>مقدار</th><th scope="col" className={styles.numeric}>جمع ردیف</th></tr></thead>
                <tbody>
                  {order.items.map((item, index) => (
                    <tr key={`${order.id}-${index}`}>
                      <td>{item.productTitle}{item.variantTitle ? ` · ${item.variantTitle}` : ""}</td>
                      <td className={styles.numeric}>{toPersianDigits(item.quantity)} {item.productUnit}</td>
                      <td className={styles.numeric}>{formatToman(rialToToman(item.lineTotalAmount))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.cardHead}>
              <span className={styles.meta}>
                {order.statusHistory.length > 0
                  ? `آخرین رویداد: ${ORDER_STATUS[order.statusHistory[0].toStatus]?.label ?? order.statusHistory[0].toStatus}${order.statusHistory[0].reason ? ` · ${order.statusHistory[0].reason}` : ""} · ${formatJalaliDateTime(order.statusHistory[0].createdAt)}`
                  : "تاکنون رویداد وضعیتی ثبت نشده است."}
              </span>
              <div className={styles.row}>
                <Button size="sm" variant="secondary" onClick={() => setDetailId(order.id)}>جزئیات سفارش</Button>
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
            </div>
          </article>
        );
      })}

      <ConfirmDialog
        open={pending !== null}
        title={`${pending?.label ?? ""} · ${pending?.order.sellerOrderNumber ?? ""}`}
        description={pending?.destructive
          ? "این تغییر وضعیت در تاریخچه سفارش ثبت می‌شود و رزرو موجودیِ سفارش آزاد می‌گردد. این عمل قابل بازگشت نیست."
          : "این تغییر وضعیت در تاریخچه سفارش ثبت می‌شود. می‌توانید یادداشت اختیاری نیز ثبت نمایید."}
        confirmLabel={pending?.label ?? "تأیید"}
        destructive={pending?.destructive}
        loading={busyId !== null}
        reasonField={{
          label: pending?.destructive ? "دلیل (اختیاری)" : "یادداشت اختیاری",
          placeholder: "توضیحی درباره این تغییر وضعیت (اختیاری)",
          minLength: 0,
          maxLength: 500,
        }}
        onConfirm={(reason) => void changeStatus(reason)}
        onClose={() => { if (!busyId) setPending(null); }}
      />

      {detailId && (
        <OrderDetailModal
          orderId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={loadOrders}
        />
      )}
    </main>
  );
}

function OrderDetailModal({ orderId, onClose, onChanged }: { orderId: string; onClose: () => void; onChanged: () => Promise<void> }) {
  const { notify } = useToast();
  const [detail, setDetail] = useState<SellerOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shipBusy, setShipBusy] = useState<string | null>(null);
  const [carrierName, setCarrierName] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [packageCount, setPackageCount] = useState("1");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try { setDetail(await getSellerOrder(orderId)); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "دریافت جزئیات سفارش ناموفق بود."); }
    finally { setLoading(false); }
  }, [orderId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const createShipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!detail) return;
    if (trackingCode.trim() && trackingCode.trim().length < 4) return notify("کد رهگیری باید حداقل ۴ نویسه باشد.", "error");
    setBusy(true);
    try {
      await createSellerShipment({
        sellerOrderId: detail.id,
        carrierName: carrierName.trim() || undefined,
        trackingCode: trackingCode.trim() || undefined,
        packageCount: Math.max(1, Number(packageCount) || 1),
        notes: notes.trim() || undefined,
      });
      notify("مرسوله برای این سفارش ثبت شد.", "success");
      setCarrierName(""); setTrackingCode(""); setNotes(""); setPackageCount("1");
      await Promise.all([load(), onChanged()]);
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "ثبت مرسوله ناموفق بود.", "error");
    } finally { setBusy(false); }
  };

  const updateShipment = async (shipmentId: string, status: string) => {
    setShipBusy(shipmentId);
    try {
      const tracking = trackingCode.trim() || undefined;
      await updateSellerShipmentStatus(shipmentId, { status, ...(tracking ? { trackingCode: tracking } : {}) });
      notify(`وضعیت مرسوله به «${SHIPMENT_STATUS[status] ?? status}» تغییر کرد.`, "success");
      setTrackingCode("");
      await Promise.all([load(), onChanged()]);
    } catch (cause) {
      notify(cause instanceof ApiError ? cause.message : "به‌روزرسانی مرسوله ناموفق بود.", "error");
    } finally { setShipBusy(null); }
  };

  const address = detail?.order.shippingAddressSnapshot as Record<string, unknown> | null | undefined;
  const addressText = address
    ? [address.province, address.city, address.addressLine].filter((v) => typeof v === "string" && v).join("، ")
    : "";
  const canCreateShipment = detail ? ["CONFIRMED", "PROCESSING", "READY_TO_SHIP"].includes(detail.status) : false;

  return (
    <Modal open title={`جزئیات سفارش · ${detail?.sellerOrderNumber ?? ""}`} onClose={() => { if (!busy && !shipBusy) onClose(); }}>
      <div className={styles.modalBody}>
        {loading && !detail && <LoadingState label="در حال دریافت جزئیات سفارش…" />}
        {error && <Alert tone="danger">{error}</Alert>}
        {detail && (
          <>
            <div className={styles.row}>
              <Badge tone={ORDER_STATUS[detail.status]?.tone ?? "neutral"}>{ORDER_STATUS[detail.status]?.label ?? detail.status}</Badge>
              <span className={styles.meta}>سفارش کل: {detail.order.orderNumber} · ثبت: {formatJalaliDateTime(detail.createdAt)}</span>
            </div>
            <div className={ws.detailList}>
              <div className={ws.detailRow}><span className={ws.detailLabel}>خریدار</span><span>{detail.order.buyerOrganization.name}</span></div>
              <div className={ws.detailRow}><span className={ws.detailLabel}>نشانی ارسال</span><span>{addressText || "ثبت نشده"}</span></div>
              <div className={ws.detailRow}><span className={ws.detailLabel}>یادداشت خریدار</span><span>{detail.order.customerNote || "—"}</span></div>
              <div className={ws.detailRow}><span className={ws.detailLabel}>وضعیت پرداخت</span><span>{detail.order.paymentIntent ? (detail.order.paymentIntent.status === "SUCCEEDED" ? "پرداخت تأییدشده" : detail.order.paymentIntent.status) : "بدون رکورد پرداخت"}</span></div>
              <div className={ws.detailRow}><span className={ws.detailLabel}>جمع اقلام</span><span>{formatToman(rialToToman(detail.subtotalAmount))}</span></div>
              <div className={ws.detailRow}><span className={ws.detailLabel}>هزینه ارسال</span><span>{formatToman(rialToToman(detail.shippingAmount))}</span></div>
              <div className={ws.detailRow}><span className={ws.detailLabel}>مبلغ کل</span><strong>{formatToman(rialToToman(detail.totalAmount))}</strong></div>
              {detail.settlement && (
                <div className={ws.detailRow}><span className={ws.detailLabel}>تسویه فروشنده</span><span>{detail.settlement.status} · خالص {formatToman(rialToToman(detail.settlement.netAmountRials))}</span></div>
              )}
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>کالا</th><th>مقدار</th><th>قیمت واحد</th><th>جمع ردیف</th></tr></thead>
                <tbody>
                  {detail.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.productTitle}{item.variantTitle ? ` · ${item.variantTitle}` : ""}{item.sellerSku ? <span className={styles.meta}> ({item.sellerSku})</span> : null}</td>
                      <td className={styles.numeric}>{toPersianDigits(item.quantity)} {item.productUnit}</td>
                      <td className={styles.numeric}>{formatToman(rialToToman(item.unitPrice))}</td>
                      <td className={styles.numeric}>{formatToman(rialToToman(item.lineTotalAmount))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <section style={{ display: "grid", gap: "var(--space-2)" }}>
              <h3 style={{ fontSize: "var(--text-base)" }}>تاریخچه وضعیت</h3>
              <ul style={{ display: "grid", gap: 4, fontSize: "var(--text-sm)" }}>
                {detail.statusHistory.map((event) => (
                  <li key={event.id}>
                    {ORDER_STATUS[event.toStatus]?.label ?? event.toStatus} · {formatJalaliDateTime(event.createdAt)}
                    {event.reason ? ` — ${event.reason}` : ""}
                  </li>
                ))}
              </ul>
            </section>

            <section style={{ display: "grid", gap: "var(--space-2)" }}>
              <h3 style={{ fontSize: "var(--text-base)" }}>مرسوله‌ها و کد رهگیری</h3>
              {detail.shipments.length === 0 && <p className={styles.meta}>هنوز مرسوله‌ای ثبت نشده است.</p>}
              {detail.shipments.map((shipment) => (
                <div key={shipment.id} className={styles.card}>
                  <div className={styles.cardHead}>
                    <div>
                      <strong>{SHIPMENT_STATUS[shipment.status] ?? shipment.status}</strong>
                      <span className={styles.meta}> · حامل: {shipment.carrierName || "—"} · کد رهگیری: {shipment.trackingCode || "—"} · بسته: {toPersianDigits(shipment.packageCount)}</span>
                    </div>
                    <div className={styles.row}>
                      {shipment.status === "PREPARING" && (
                        <Button size="sm" variant="secondary" disabled={shipBusy === shipment.id} onClick={() => void updateShipment(shipment.id, "READY_TO_SHIP")}>آماده ارسال</Button>
                      )}
                      {["PREPARING", "READY_TO_SHIP"].includes(shipment.status) && (
                        <Button size="sm" variant="seller" loading={shipBusy === shipment.id} onClick={() => void updateShipment(shipment.id, "SHIPPED")}>ثبت ارسال</Button>
                      )}
                      {shipment.status === "SHIPPED" && (
                        <>
                          <Button size="sm" variant="secondary" disabled={shipBusy === shipment.id} onClick={() => void updateShipment(shipment.id, "IN_TRANSIT")}>در حال حمل</Button>
                          <Button size="sm" variant="seller" loading={shipBusy === shipment.id} onClick={() => void updateShipment(shipment.id, "DELIVERED")}>تحویل شده</Button>
                        </>
                      )}
                      {shipment.status === "IN_TRANSIT" && (
                        <Button size="sm" variant="seller" loading={shipBusy === shipment.id} onClick={() => void updateShipment(shipment.id, "DELIVERED")}>تحویل شده</Button>
                      )}
                    </div>
                  </div>
                  {shipment.events.length > 0 && (
                    <ul style={{ display: "grid", gap: 4, fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
                      {shipment.events.map((event) => (
                        <li key={event.id}>{SHIPMENT_STATUS[event.status] ?? event.status} · {formatJalaliDateTime(event.occurredAt)}{event.note ? ` — ${event.note}` : ""}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </section>

            {canCreateShipment && (
              <form className={styles.modalBody} onSubmit={createShipment} noValidate>
                <h3 style={{ fontSize: "var(--text-base)" }}>ثبت مرسوله جدید</h3>
                <div className={ws.formGrid}>
                  <Field label="نام حامل" htmlFor="ship-carrier"><Input id="ship-carrier" value={carrierName} onChange={(e) => setCarrierName(e.target.value)} placeholder="مثلاً پست پیشتاز" /></Field>
                  <Field label="کد رهگیری" htmlFor="ship-tracking"><Input id="ship-tracking" value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} /></Field>
                  <Field label="تعداد بسته" htmlFor="ship-packages"><Input id="ship-packages" type="number" min={1} max={999} value={packageCount} onChange={(e) => setPackageCount(e.target.value)} /></Field>
                </div>
                <Field label="توضیحات" htmlFor="ship-notes"><Textarea id="ship-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
                <div className={ws.actionRow}><Button type="submit" size="sm" loading={busy}>ثبت مرسوله</Button></div>
              </form>
            )}

            <div className={ws.actionRow}><Button type="button" variant="secondary" disabled={busy || shipBusy !== null} onClick={onClose}>بستن</Button></div>
          </>
        )}
      </div>
    </Modal>
  );
}
