"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type OrderRow = {
  id: string; orderNumber: string; status: string; totalAmount: string; placedAt: string; isProblem: boolean;
  buyerOrganization: { name: string };
  paymentIntent: { status: string; amountRials: string; succeededAt: string | null; isProblem: boolean } | null;
  sellerOrders: Array<{ sellerOrderNumber: string; status: string; store: { name: string }; shipmentCount: number; itemCount: number }>;
};
type OrderDetail = {
  id: string; orderNumber: string; status: string; subtotalAmount: string; shippingAmount: string; taxAmount: string; totalAmount: string; customerNote: string | null; placedAt: string;
  buyerOrganization: { name: string; legalName: string | null; phone: string | null; email: string | null; nationalId: string | null };
  shippingAddressSnapshot: { province?: string; city?: string; addressLine?: string; recipient?: string; phone?: string } | null;
  statusHistory: Array<{ fromStatus: string | null; toStatus: string; reason: string | null; note: string | null; createdAt: string }>;
  paymentIntent: { status: string; amountRials: string; succeededAt: string | null; attempts: Array<{ status: string; provider: string; providerReferenceId: string | null; failureCode: string | null; amountRials: string; createdAt: string }> } | null;
  sellerOrders: Array<{
    sellerOrderNumber: string; status: string; totalAmount: string; store: { name: string };
    items: Array<{ productTitle: string; quantity: string; productUnit: string; unitPrice: string; lineTotalAmount: string }>;
    shipments: Array<{ status: string; carrierName: string | null; trackingCode: string | null; events: Array<{ status: string; location: string | null; note: string | null; occurredAt: string }> }>;
    settlement: { status: string; grossAmountRials: string; commissionRials: string; netAmountRials: string } | null;
  }>;
  supportTickets: Array<{ id: string; ticketNumber: string; subject: string; status: string; audience: string }>;
};
const ORDER_LABELS: Record<string, string> = { PENDING_CONFIRMATION: "در انتظار تأیید", CONFIRMED: "تأیید شده", PROCESSING: "در حال پردازش", PARTIALLY_SHIPPED: "ارسال جزئی", SHIPPED: "ارسال شده", PARTIALLY_COMPLETED: "تکمیل جزئی", COMPLETED: "تکمیل شده", CANCELLED: "لغو شده", REJECTED: "ردشده" };
function toman(v: string | null | undefined) { if (!v) return "—"; try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function AdminOrdersPage() {
  const [items, setItems] = useState<OrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [problem, setProblem] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<OrderDetail | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (search.trim()) params.set("search", search.trim());
      if (problem) params.set("problem", "true");
      params.set("page", String(page));
      const result = await apiRequest<{ items: OrderRow[]; total: number }>(`/admin/orders?${params.toString()}`);
      setItems(result.items ?? []);
      setTotal(result.total ?? 0);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت سفارش‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [status, search, problem, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openDetail = useCallback(async (id: string) => {
    setError(null);
    try {
      setDetail(await apiRequest<OrderDetail>(`/admin/orders/${id}`));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت جزئیات سفارش ناموفق بود.");
    }
  }, []);

  useEffect(() => {
    const id = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("order") : null;
    if (id) {
      const timer = window.setTimeout(() => void openDetail(id), 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [openDetail]);

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · سفارش‌ها" title="مدیریت سفارش‌ها" description="مشاهده تمام سفارش‌ها، وضعیت پرداخت و ارسال و پیگیری سفارش‌های مشکل‌دار." />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className={styles.panel}>
        <div className={styles.formGrid}>
          <Field label="جست‌وجو" htmlFor="order-search"><Input id="order-search" value={search} placeholder="شماره سفارش یا خریدار" onChange={(event) => setSearch(event.target.value)} /></Field>
          <Field label="وضعیت سفارش" htmlFor="order-status">
            <Select id="order-status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
              <option value="">همه</option>
              {Object.entries(ORDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            <input type="checkbox" checked={problem} onChange={(event) => { setPage(1); setProblem(event.target.checked); }} />
            فقط سفارش‌های مشکل‌دار
          </label>
          <div className={styles.actionRow}><Button size="sm" onClick={() => void load()}>اعمال فیلتر</Button></div>
        </div>
        {loading && <LoadingState label="در حال دریافت سفارش‌ها..." />}
        {!loading && items.length === 0 && <p className={styles.panelSubtitle}>سفارشی یافت نشد.</p>}
        {!loading && items.map((row) => (
          <button key={row.id} type="button" className={styles.listItem} style={{ width: "100%", textAlign: "start" }} onClick={() => void openDetail(row.id)}>
            <div className={styles.listHead}>
              <strong className={styles.listTitle}>{row.orderNumber} — {row.buyerOrganization.name}</strong>
              <StatusBadge status={row.status.toLowerCase()} label={ORDER_LABELS[row.status] ?? row.status} />
            </div>
            <span className={styles.listMeta}>
              مبلغ: {toman(row.totalAmount)} • ثبت: {formatJalaliDateTime(row.placedAt)} • پرداخت: {row.paymentIntent?.status ?? "پرداخت‌نشده"} • فروشندگان: {row.sellerOrders.map((so) => so.store.name).join("، ")}
              {row.isProblem ? " • ⚠ مشکل‌دار" : ""}
            </span>
          </button>
        ))}
        <div className={styles.actionRow}>
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>صفحه قبل</Button>
          <span className={styles.listMeta}>صفحه {toPersianDigits(page)} از {toPersianDigits(Math.max(1, Math.ceil(total / 20)))} • {toPersianDigits(total)} سفارش</span>
          <Button size="sm" variant="secondary" disabled={page >= Math.ceil(total / 20)} onClick={() => setPage((p) => p + 1)}>صفحه بعد</Button>
        </div>
      </div>

      {detail && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>جزئیات سفارش {detail.orderNumber}</h2>
              <p className={styles.panelSubtitle}>خریدار: {detail.buyerOrganization.name} • ثبت: {formatJalaliDateTime(detail.placedAt)}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setDetail(null)}>بستن</Button>
          </div>
          <div className={styles.detailList}>
            <div className={styles.detailRow}><span className={styles.detailLabel}>وضعیت سفارش</span><span>{ORDER_LABELS[detail.status] ?? detail.status}</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>مبلغ کل</span><span>{toman(detail.totalAmount)} (کالا: {toman(detail.subtotalAmount)}، ارسال: {toman(detail.shippingAmount)}، مالیات: {toman(detail.taxAmount)})</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>وضعیت پرداخت</span><span>{detail.paymentIntent ? detail.paymentIntent.status : "پرداخت‌نشده"}{detail.paymentIntent?.succeededAt ? ` — ${formatJalaliDateTime(detail.paymentIntent.succeededAt)}` : ""}</span></div>
            {detail.shippingAddressSnapshot && <div className={styles.detailRow}><span className={styles.detailLabel}>نشانی ارسال</span><span>{detail.shippingAddressSnapshot.province} {detail.shippingAddressSnapshot.city} — {detail.shippingAddressSnapshot.addressLine}</span></div>}
            {detail.customerNote && <div className={styles.detailRow}><span className={styles.detailLabel}>یادداشت خریدار</span><span>{detail.customerNote}</span></div>}
          </div>
          {detail.paymentIntent?.attempts && detail.paymentIntent.attempts.length > 0 && (
            <div>
              <h3 className={styles.panelTitle}>تلاش‌های پرداخت</h3>
              {detail.paymentIntent.attempts.map((attempt, index) => (
                <div key={index} className={styles.detailRow}>
                  <span>{formatJalaliDateTime(attempt.createdAt)}</span><span>{attempt.status}</span><span>{toman(attempt.amountRials)}</span><span dir="ltr">{attempt.providerReferenceId ?? attempt.failureCode ?? "—"}</span>
                </div>
              ))}
            </div>
          )}
          {detail.sellerOrders.map((sellerOrder) => (
            <div key={sellerOrder.sellerOrderNumber} className={styles.panel} style={{ marginTop: "var(--space-3)" }}>
              <div className={styles.panelHeader}>
                <h3 className={styles.panelTitle}>فروشنده: {sellerOrder.store.name} ({sellerOrder.sellerOrderNumber})</h3>
                <StatusBadge status={sellerOrder.status.toLowerCase()} label={ORDER_LABELS[sellerOrder.status] ?? sellerOrder.status} />
              </div>
              {sellerOrder.items.map((item, index) => (
                <div key={index} className={styles.detailRow}>
                  <span>{item.productTitle}</span><span>{toPersianDigits(item.quantity)} {item.productUnit}</span><span>{toman(item.unitPrice)}</span><span>{toman(item.lineTotalAmount)}</span>
                </div>
              ))}
              {sellerOrder.shipments.map((shipment, index) => (
                <div key={index} className={styles.listItem}>
                  <span className={styles.listMeta}>مرسوله: {shipment.status} • {shipment.carrierName ?? "حمل‌کننده نامشخص"} • کد رهگیری: {shipment.trackingCode ?? "—"}</span>
                  {shipment.events.map((event, idx) => (
                    <span key={idx} className={styles.listMeta}>{formatJalaliDateTime(event.occurredAt)} — {event.status}{event.location ? ` (${event.location})` : ""}{event.note ? `: ${event.note}` : ""}</span>
                  ))}
                </div>
              ))}
              {sellerOrder.settlement && (
                <span className={styles.listMeta}>تسویه: {sellerOrder.settlement.status} • ناخالص {toman(sellerOrder.settlement.grossAmountRials)} • کارمزد {toman(sellerOrder.settlement.commissionRials)} • خالص {toman(sellerOrder.settlement.netAmountRials)}</span>
              )}
            </div>
          ))}
          {detail.supportTickets.length > 0 && (
            <div>
              <h3 className={styles.panelTitle}>تیکت‌های مرتبط</h3>
              {detail.supportTickets.map((ticket) => <span key={ticket.id} className={styles.listMeta}>{ticket.ticketNumber} — {ticket.subject} ({ticket.status})</span>)}
            </div>
          )}
          <div>
            <h3 className={styles.panelTitle}>تاریخچه وضعیت</h3>
            {detail.statusHistory.map((row, index) => (
              <div key={index} className={styles.detailRow}>
                <span>{formatJalaliDateTime(row.createdAt)}</span><span>{row.fromStatus ? `${row.fromStatus} ← ` : ""}{row.toStatus}</span><span>{row.reason ?? row.note ?? ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
