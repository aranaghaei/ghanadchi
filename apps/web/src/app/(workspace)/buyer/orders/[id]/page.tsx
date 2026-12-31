"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Alert } from "@/components/ui/Surface";
import { Skeleton, StatusBadge } from "@/components/ui/Feedback";
import { apiRequest, ApiError } from "@/lib/api/client";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";

function rialToToman(v: string | undefined) { if (!v) return 0; return Number(BigInt(v) / 10n); }
const STATUS_LABELS: Record<string, string> = { PENDING_CONFIRMATION: "در انتظار تأیید", CONFIRMED: "تأیید شده", PROCESSING: "در حال پردازش", SHIPPED: "ارسال شده", DELIVERED: "تحویل شده", COMPLETED: "تکمیل شده", CANCELLED: "لغو شده" };

export default function BuyerOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (!params?.id) return; apiRequest(`/buyer/orders/${params.id}`).then(setOrder).catch((e) => setError(e instanceof ApiError ? e.message : "خطا در دریافت سفارش.")); }, [params?.id]);

  if (error) return <main style={{ padding: "1rem" }}><Alert tone="danger">{error}</Alert></main>;
  if (!order) return <main style={{ padding: "1rem" }}><Skeleton lines={8} /></main>;

  return (
    <main style={{ padding: "1rem", display: "grid", gap: "1rem" }}>
      <div><Link href="/buyer/orders">← بازگشت به سفارش‌ها</Link></div>
      <h1 style={{ margin: 0 }}>سفارش {order.orderNumber}</h1>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
        <StatusBadge status={order.status === "CONFIRMED" || order.status === "COMPLETED" ? "approved" : order.status === "CANCELLED" ? "cancelled" : "pending"} label={STATUS_LABELS[order.status] ?? order.status} />
        <span>{formatJalaliDateTime(order.placedAt)}</span>
      </div>
      <div>مبلغ کل: <strong>{formatToman(rialToToman(order.totalAmount))}</strong></div>
      <div>وضعیت پرداخت: <strong>{order.paymentIntent?.status === "SUCCEEDED" ? "پرداخت شده" : (order.paymentIntent?.status ?? "نامشخص/در انتظار")}</strong></div>
      {(order.sellerOrders ?? []).map((so: any) => (
        <section key={so.sellerOrderNumber} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}><strong>{so.store?.name ?? "فروشنده"}</strong><span>{so.sellerOrderNumber} • {STATUS_LABELS[so.status] ?? so.status}</span></div>
          {(so.items ?? []).map((item: any, idx: number) => <div key={idx} style={{ display: "flex", justifyContent: "space-between", gap: "1rem", padding: "0.5rem 0", borderBottom: "1px solid var(--border)" }}><span>{item.productTitle} × {toPersianDigits(Number(item.quantity))} {item.productUnit}</span><strong>{formatToman(rialToToman(item.lineTotalAmount))}</strong></div>)}
        </section>
      ))}
      {order.shippingAddressSnapshot && <section style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "1rem" }}><h2 style={{ marginTop: 0 }}>نشانی ارسال</h2><p style={{ margin: 0 }}>{order.shippingAddressSnapshot.recipient} — {order.shippingAddressSnapshot.province}، {order.shippingAddressSnapshot.city}، {order.shippingAddressSnapshot.addressLine} — {order.shippingAddressSnapshot.postalCode}</p></section>}
      <section style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "1rem" }}><h2 style={{ marginTop: 0 }}>تاریخچه وضعیت</h2>{(order.statusHistory ?? []).map((h: any, i: number) => <div key={i} style={{ padding: "0.35rem 0", borderBottom: "1px solid var(--border)" }}><strong>{STATUS_LABELS[h.toStatus] ?? h.toStatus}</strong> <span style={{ color: "var(--foreground-muted)" }}>{formatJalaliDateTime(h.createdAt)}</span>{h.reason ? <div>{h.reason}</div> : null}</div>)}</section>
    </main>
  );
}
