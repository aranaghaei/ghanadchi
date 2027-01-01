"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDate, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type SellerRow = {
  id: string; name: string; slug: string; status: string; supportPhone: string | null; supportEmail: string | null; createdAt: string;
  publishedAt: string | null; offersCount: number; sellerOrdersCount: number;
  organization: { id: string; name: string; legalName: string | null; type: string; status: string; nationalId: string | null; economicCode: string | null; phone: string | null; email: string | null };
  latestVerification: { id: string; type: string; status: string; createdAt: string } | null;
};
const STORE_LABELS: Record<string, string> = { DRAFT: "پیش‌نویس", PENDING_REVIEW: "در انتظار تأیید", ACTIVE: "فعال", SUSPENDED: "تعلیق‌شده", CLOSED: "بسته‌شده" };

export default function AdminSellersPage() {
  const [items, setItems] = useState<SellerRow[]>([]);
  const [search, setSearch] = useState("");
  const [storeStatus, setStoreStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [target, setTarget] = useState<{ storeId: string; name: string; status: "ACTIVE" | "SUSPENDED" | "CLOSED" | "DRAFT" } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (storeStatus) params.set("storeStatus", storeStatus);
      const result = await apiRequest<{ items: SellerRow[] }>(`/admin/sellers?${params.toString()}`);
      setItems(result.items ?? []);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت فروشندگان ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [search, storeStatus]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function changeStatus() {
    if (!target) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/sellers/${target.storeId}/status`, { method: "POST", body: JSON.stringify({ status: target.status, reason: reason.trim() || undefined }) });
      setNotice(`وضعیت فروشگاه «${target.name}» به ${STORE_LABELS[target.status]} تغییر کرد.`);
      setTarget(null);
      setReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "تغییر وضعیت فروشگاه ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · تأمین‌کنندگان" title="مدیریت فروشندگان" description="بررسی درخواست‌های فروشندگی، تأیید یا رد، تعلیق حساب و مشاهده وضعیت فعالیت فروشگاه‌ها." />
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <div className={styles.panel}>
        <div className={styles.formGrid}>
          <Field label="جست‌وجو" htmlFor="seller-search"><Input id="seller-search" value={search} placeholder="نام فروشگاه یا سازمان" onChange={(event) => setSearch(event.target.value)} /></Field>
          <Field label="وضعیت فروشگاه" htmlFor="seller-status">
            <Select id="seller-status" value={storeStatus} onChange={(event) => setStoreStatus(event.target.value)}>
              <option value="">همه</option>
              {Object.entries(STORE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <div className={styles.actionRow}><Button size="sm" onClick={() => void load()}>اعمال فیلتر</Button></div>
        </div>
        {loading && <LoadingState label="در حال دریافت فروشندگان..." />}
        {!loading && items.length === 0 && <p className={styles.panelSubtitle}>فروشنده‌ای یافت نشد.</p>}
        {!loading && items.map((row) => (
          <div key={row.id} className={styles.listItem}>
            <div className={styles.listHead}>
              <strong className={styles.listTitle}>{row.name} — {row.organization.name}</strong>
              <StatusBadge status={row.status.toLowerCase()} label={STORE_LABELS[row.status] ?? row.status} />
            </div>
            <span className={styles.listMeta}>
              سازمان: {row.organization.status} • شناسه ملی: {row.organization.nationalId ?? "—"} • محصولات: {toPersianDigits(row.offersCount)} • سفارش‌ها: {toPersianDigits(row.sellerOrdersCount)} • ثبت: {formatJalaliDate(row.createdAt)}
            </span>
            <span className={styles.listMeta}>
              آخرین احراز هویت: {row.latestVerification ? `${row.latestVerification.type} — ${row.latestVerification.status}` : "ثبت نشده"} • تلفن: {row.organization.phone ?? row.supportPhone ?? "—"} • ایمیل: {row.organization.email ?? row.supportEmail ?? "—"}
            </span>
            <div className={styles.actionRow}>
              {row.status !== "ACTIVE" && <Button size="sm" onClick={() => setTarget({ storeId: row.id, name: row.name, status: "ACTIVE" })}>تأیید و فعال‌سازی</Button>}
              {row.status !== "SUSPENDED" && <Button size="sm" variant="secondary" onClick={() => setTarget({ storeId: row.id, name: row.name, status: "SUSPENDED" })}>تعلیق</Button>}
              {row.status !== "CLOSED" && <Button size="sm" variant="secondary" onClick={() => setTarget({ storeId: row.id, name: row.name, status: "CLOSED" })}>بستن</Button>}
            </div>
          </div>
        ))}
      </div>
      {target && (
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>{target.status === "ACTIVE" ? "تأیید و فعال‌سازی" : target.status === "SUSPENDED" ? "تعلیق" : "بستن"} فروشگاه «{target.name}»</h2>
          <Field label="دلیل (برای تعلیق و بستن الزامی است)" htmlFor="seller-reason">
            <Input id="seller-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <div className={styles.actionRow}>
            <Button onClick={() => void changeStatus()} disabled={busy}>{busy ? "در حال ذخیره..." : "تأیید تغییر"}</Button>
            <Button variant="secondary" onClick={() => { setTarget(null); setReason(""); }} disabled={busy}>انصراف</Button>
          </div>
        </div>
      )}
    </div>
  );
}
