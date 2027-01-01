"use client";

import { useEffect, useState } from "react";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { Button } from "@/components/ui/Button";
import { apiRequest, ApiError } from "@/lib/api/client";

const STATUS_LABELS: Record<string, string> = { PREPARING: "در حال آماده‌سازی", READY_TO_SHIP: "آماده ارسال", SHIPPED: "ارسال شده", IN_TRANSIT: "در حال حمل", DELIVERED: "تحویل شده", RETURNED: "برگشت خورده", FAILED: "ناموفق" };
const NEXTS: Record<string, string[]> = { PREPARING: ["READY_TO_SHIP", "SHIPPED"], READY_TO_SHIP: ["SHIPPED"], SHIPPED: ["IN_TRANSIT", "DELIVERED", "RETURNED", "FAILED"], IN_TRANSIT: ["DELIVERED", "RETURNED", "FAILED"], DELIVERED: [], RETURNED: [], FAILED: [] };

export default function SellerShippingPage() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => { setLoading(true); setError(null); try { setItems(await apiRequest<any[]>('/seller/shipments')); } catch (e) { setError(e instanceof ApiError ? e.message : 'خطا در دریافت مرسوله‌ها.'); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);

  const update = async (id: string, status: string) => {
    const trackingCode = window.prompt('کد رهگیری (اختیاری):') ?? undefined;
    const note = window.prompt('یادداشت وضعیت (اختیاری):') ?? undefined;
    setBusy(id); setError(null);
    try { await apiRequest(`/seller/shipments/${id}/status`, { method: 'POST', body: JSON.stringify({ status, trackingCode: trackingCode || undefined, note: note || undefined }) }); await load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'به‌روزرسانی مرسوله ناموفق بود.'); }
    finally { setBusy(null); }
  };

  return (
    <main style={{ padding: '1rem', display: 'grid', gap: '1rem' }}>
      <PageTitle eyebrow="فروشنده • ارسال" title="مرسوله‌ها و رهگیری" description="مرسوله‌های واقعی فروشگاه شما از API دریافت می‌شوند. وضعیت و کد رهگیری را ثبت کنید." action={<Button variant="secondary" size="sm" onClick={() => void load()} loading={loading}>بازخوانی</Button>} />
      {error && <Alert tone="danger">{error}</Alert>}
      {!loading && items.length === 0 && <Alert tone="info">مرسوله‌ای ثبت نشده است. از صفحه سفارش‌ها برای سفارش‌های آماده ارسال، مرسوله ایجاد کنید (API آماده است).</Alert>}
      {items.map((s) => (
        <section key={s.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div><strong>{s.sellerOrder?.sellerOrderNumber ?? s.sellerOrderId}</strong> <span style={{ color: 'var(--foreground-muted)' }}>({s.sellerOrder?.order?.orderNumber ?? '-'})</span></div>
            <div>{STATUS_LABELS[s.status] ?? s.status}</div>
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--foreground-muted)', marginTop: '0.5rem' }}>حامل: {s.carrierName || '-'} | کد رهگیری: {s.trackingCode || '-'} | بسته: {s.packageCount}</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
            {(NEXTS[s.status] ?? []).map((next) => <Button key={next} size="sm" variant="secondary" disabled={busy === s.id} onClick={() => void update(s.id, next)}>{STATUS_LABELS[next] ?? next}</Button>)}
          </div>
          <details style={{ marginTop: '0.75rem' }}>
            <summary>تاریخچه رهگیری ({s.events?.length ?? 0})</summary>
            <ul>{(s.events ?? []).map((e: any) => <li key={e.id}>{STATUS_LABELS[e.status] ?? e.status} — {new Date(e.occurredAt).toLocaleString('fa-IR')} {e.note ? `— ${e.note}` : ''}</li>)}</ul>
          </details>
        </section>
      ))}
    </main>
  );
}
