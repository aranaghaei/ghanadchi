"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDate, formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type ProductRow = {
  id: string; name: string; slug: string; status: string; baseUnit: string; shortDescription: string | null; createdAt: string; updatedAt: string;
  categories: Array<{ id: string; name: string }>;
  offers: Array<{ id: string; status: string; unitPrice: string | null; currency: string; minimumQuantity: string; store: { id: string; name: string; organizationId: string } }>;
};
const STATUS_LABELS: Record<string, string> = { DRAFT: "پیش‌نویس", PENDING_REVIEW: "در انتظار بررسی", ACTIVE: "فعال", REJECTED: "ردشده", ARCHIVED: "غیرفعال" };
function toman(v: string | null) { if (!v) return "—"; try { return formatToman(Number(BigInt(v) / 10n)); } catch { return "—"; } }

export default function AdminProductModerationPage() {
  const [items, setItems] = useState<ProductRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING_REVIEW");
  const [search, setSearch] = useState("");
  const [counts, setCounts] = useState<Array<{ status: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; name: string; decision: "APPROVE" | "REJECT" } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const result = await apiRequest<{ items: ProductRow[]; counts: Array<{ status: string; count: number }> }>(`/admin/products?${params.toString()}`);
      setItems(result.items ?? []);
      setCounts(result.counts ?? []);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت محصولات ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function review() {
    if (!target) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/products/${target.id}/review`, { method: "POST", body: JSON.stringify({ decision: target.decision, reason: reason.trim() || undefined }) });
      setNotice(target.decision === "APPROVE" ? `محصول «${target.name}» تأیید شد.` : `محصول «${target.name}» رد شد.`);
      setTarget(null);
      setReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "ثبت نتیجه بررسی محصول ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · کاتالوگ" title="بررسی محصولات" description="بررسی محصولات جدید، تأیید یا رد محصول و مدیریت محصولات غیرفعال." />
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <div className={styles.panel}>
        <div className={styles.formGrid}>
          <Field label="جست‌وجو" htmlFor="product-search"><Input id="product-search" value={search} placeholder="نام یا شناسه محصول" onChange={(event) => setSearch(event.target.value)} /></Field>
          <Field label="وضعیت محصول" htmlFor="product-status">
            <Select id="product-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">همه</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <div className={styles.actionRow}><Button size="sm" onClick={() => void load()}>اعمال فیلتر</Button></div>
        </div>
        {counts.length > 0 && (
          <div className={styles.actionRow}>
            {counts.map((row) => <span key={row.status} className={styles.listMeta}>{STATUS_LABELS[row.status] ?? row.status}: {toPersianDigits(row.count)}</span>)}
          </div>
        )}
        {loading && <LoadingState label="در حال دریافت محصولات..." />}
        {!loading && items.length === 0 && <p className={styles.panelSubtitle}>محصولی با این فیلتر یافت نشد.</p>}
        {!loading && items.map((row) => (
          <div key={row.id} className={styles.listItem}>
            <div className={styles.listHead}>
              <strong className={styles.listTitle}>{row.name}</strong>
              <StatusBadge status={row.status.toLowerCase()} label={STATUS_LABELS[row.status] ?? row.status} />
            </div>
            <span className={styles.listMeta}>
              {row.categories.map((category) => category.name).join("، ") || "بدون دسته‌بندی"} • واحد: {row.baseUnit} • به‌روزرسانی: {formatJalaliDate(row.updatedAt)}
            </span>
            {row.offers.map((offer) => (
              <span key={offer.id} className={styles.listMeta}>فروشنده: {offer.store.name} • قیمت: {toman(offer.unitPrice)} • حداقل سفارش: {toPersianDigits(offer.minimumQuantity)} • وضعیت پیشنهاد: {offer.status}</span>
            ))}
            {row.status === "PENDING_REVIEW" && (
              <div className={styles.actionRow}>
                <Button size="sm" onClick={() => { setTarget({ id: row.id, name: row.name, decision: "APPROVE" }); setReason(""); }}>تأیید محصول</Button>
                <Button size="sm" variant="secondary" onClick={() => { setTarget({ id: row.id, name: row.name, decision: "REJECT" }); setReason(""); }}>رد محصول</Button>
              </div>
            )}
          </div>
        ))}
      </div>
      {target && (
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>{target.decision === "APPROVE" ? "تأیید" : "رد"} محصول «{target.name}»</h2>
          <Field label={target.decision === "REJECT" ? "دلیل رد (الزامی)" : "توضیح (اختیاری)"} htmlFor="product-reason">
            <Input id="product-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <div className={styles.actionRow}>
            <Button onClick={() => void review()} disabled={busy}>{busy ? "در حال ثبت..." : "ثبت نتیجه"}</Button>
            <Button variant="secondary" onClick={() => { setTarget(null); setReason(""); }} disabled={busy}>انصراف</Button>
          </div>
        </div>
      )}
    </div>
  );
}
