"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDate, formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type InvoiceRow = {
  id: string; invoiceNumber: string; orderId: string; orderNumber: string; orderStatus: string; paymentStatus: string;
  currency: string; subtotalRials: string; discountRials: string; shippingRials: string; taxRials: string; totalRials: string; issuedAt: string; itemCount: number; sellers: string[];
};
type InvoiceDetail = {
  invoiceNumber: string; issuedAt: string; status: string; buyer: { name: string; legalName: string | null; nationalId: string | null; economicCode: string | null; phone: string | null; email: string | null };
  shippingAddress: { title?: string; recipient?: string; phone?: string; province?: string; city?: string; addressLine?: string; postalCode?: string } | null;
  payment: { status: string; amountRials: string; paidAt: string | null; method: string | null; reference: string | null };
  totals: { subtotalRials: string; discountRials: string; shippingRials: string; taxRials: string; totalRials: string };
  sellers: Array<{ sellerOrderNumber: string; status: string; store: { name: string }; totals: { totalRials: string }; items: Array<{ productTitle: string; quantity: string; productUnit: string; unitPrice: string; lineTotalAmount: string }> }>;
};
const PAY_LABELS: Record<string, string> = { SUCCEEDED: "پرداخت‌شده", UNPAID: "پرداخت‌نشده", PENDING: "در انتظار پرداخت", FAILED: "ناموفق", REQUIRES_RECONCILIATION: "نیازمند تطبیق" };
function toman(v: string) { try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function BuyerInvoicesPage() {
  const [items, setItems] = useState<InvoiceRow[]>([]);
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<{ items: InvoiceRow[] }>("/buyer/invoices")
      .then((result) => { if (active) setItems(result.items ?? []); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت فاکتورها ناموفق بود."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const openInvoice = useCallback(async (orderId: string) => {
    setError(null);
    try {
      setDetail(await apiRequest<InvoiceDetail>(`/buyer/invoices/${orderId}`));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت جزئیات فاکتور ناموفق بود.");
    }
  }, []);

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="فضای خریدار · اسناد" title="فاکتورها" description="فاکتورهای خرید شما بر اساس سفارش‌ها و وضعیت پرداخت واقعی." />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>فهرست فاکتورها</h2></div>
        {loading && <LoadingState label="در حال دریافت فاکتورها..." />}
        {!loading && items.length === 0 && <p className={styles.panelSubtitle}>فاکتوری وجود ندارد.</p>}
        {!loading && items.length > 0 && (
          <div className={styles.detailList}>
            {items.map((row) => (
              <div key={row.id} className={styles.detailRow}>
                <button type="button" className={styles.cellLink} onClick={() => void openInvoice(row.orderId)}>{row.invoiceNumber}</button>
                <span>{formatJalaliDate(row.issuedAt)}</span>
                <span>{row.sellers.join("، ")}</span>
                <StatusBadge status={row.paymentStatus.toLowerCase()} label={PAY_LABELS[row.paymentStatus] ?? row.paymentStatus} />
                <span>{toman(row.totalRials)}</span>
                <span>{toPersianDigits(row.itemCount)} قلم</span>
                <Link href={`/buyer/orders/${row.orderId}`} className={styles.cellLink}>سفارش</Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {detail && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>فاکتور {detail.invoiceNumber}</h2>
              <p className={styles.panelSubtitle}>تاریخ صدور: {formatJalaliDateTime(detail.issuedAt)} • وضعیت پرداخت: {PAY_LABELS[detail.payment.status] ?? detail.payment.status}</p>
            </div>
            <div className={styles.actionRow}>
              <Button variant="secondary" size="sm" onClick={() => window.print()}>چاپ / ذخیره PDF</Button>
              <Button variant="secondary" size="sm" onClick={() => setDetail(null)}>بستن</Button>
            </div>
          </div>
          <div className={styles.detailList}>
            <div className={styles.detailRow}><span className={styles.detailLabel}>خریدار</span><span>{detail.buyer.name}{detail.buyer.nationalId ? ` — شناسه ملی ${detail.buyer.nationalId}` : ""}</span></div>
            {detail.shippingAddress && <div className={styles.detailRow}><span className={styles.detailLabel}>نشانی ارسال</span><span>{detail.shippingAddress.province} {detail.shippingAddress.city} — {detail.shippingAddress.addressLine}</span></div>}
            <div className={styles.detailRow}><span className={styles.detailLabel}>شناسه پرداخت</span><span dir="ltr">{detail.payment.reference ?? "—"}</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>زمان پرداخت</span><span>{detail.payment.paidAt ? formatJalaliDateTime(detail.payment.paidAt) : "—"}</span></div>
          </div>
          {detail.sellers.map((seller) => (
            <div key={seller.sellerOrderNumber} className={styles.panel} style={{ marginTop: "var(--space-4)" }}>
              <div className={styles.panelHeader}><h3 className={styles.panelTitle}>فروشنده: {seller.store.name}</h3><StatusBadge status={seller.status.toLowerCase()} label={seller.status} /></div>
              {seller.items.map((item, index) => (
                <div key={`${seller.sellerOrderNumber}-${index}`} className={styles.detailRow}>
                  <span>{item.productTitle}</span>
                  <span>{toPersianDigits(item.quantity)} {item.productUnit}</span>
                  <span>{toman(item.unitPrice)}</span>
                  <span>{toman(item.lineTotalAmount)}</span>
                </div>
              ))}
            </div>
          ))}
          <div className={styles.detailList} style={{ marginTop: "var(--space-4)" }}>
            <div className={styles.detailRow}><span className={styles.detailLabel}>جمع کالاها</span><span>{toman(detail.totals.subtotalRials)}</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>تخفیف</span><span>{toman(detail.totals.discountRials)}</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>هزینه ارسال</span><span>{toman(detail.totals.shippingRials)}</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>مالیات</span><span>{toman(detail.totals.taxRials)}</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>مبلغ کل</span><strong>{toman(detail.totals.totalRials)}</strong></div>
          </div>
        </div>
      )}
    </div>
  );
}
