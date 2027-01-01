"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDate, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type OrgRow = {
  id: string; name: string; legalName: string | null; slug: string; type: string; status: string; nationalId: string | null; economicCode: string | null;
  email: string | null; phone: string | null; createdAt: string; membersCount: number; addressesCount: number; ordersCount: number;
  store: { id: string; name: string; status: string } | null;
};
const STATUS_LABELS: Record<string, string> = { PENDING: "در انتظار", ACTIVE: "فعال", SUSPENDED: "تعلیق‌شده", REJECTED: "ردشده", ARCHIVED: "بایگانی" };

export default function AdminOrganizationsPage() {
  const [items, setItems] = useState<OrgRow[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; name: string; status: "ACTIVE" | "SUSPENDED" } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      const result = await apiRequest<{ items: OrgRow[]; total: number }>(`/admin/organizations?${params.toString()}`);
      setItems(result.items ?? []);
      setTotal(result.total ?? 0);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت سازمان‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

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
      await apiRequest(`/admin/organizations/${target.id}/status`, { method: "PATCH", body: JSON.stringify({ status: target.status, reason: reason.trim() || undefined }) });
      setNotice(`وضعیت سازمان «${target.name}» تغییر کرد.`);
      setTarget(null);
      setReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "تغییر وضعیت سازمان ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · سازمان‌ها" title="مدیریت سازمان‌ها" description={`${toPersianDigits(total)} سازمان ثبت شده است. فعال یا غیرفعال کردن حساب سازمان تمام اعضای آن را تحت تأثیر قرار می‌دهد.`} />
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <div className={styles.panel}>
        <div className={styles.formGrid}>
          <Field label="جست‌وجو" htmlFor="org-search"><Input id="org-search" value={search} placeholder="نام، ایمیل یا تلفن" onChange={(event) => setSearch(event.target.value)} /></Field>
          <Field label="وضعیت" htmlFor="org-status">
            <Select id="org-status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">همه</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <div className={styles.actionRow}><Button size="sm" onClick={() => void load()}>اعمال فیلتر</Button></div>
        </div>
        {loading && <LoadingState label="در حال دریافت سازمان‌ها..." />}
        {!loading && items.length === 0 && <p className={styles.panelSubtitle}>سازمانی یافت نشد.</p>}
        {!loading && items.map((row) => (
          <div key={row.id} className={styles.listItem}>
            <div className={styles.listHead}>
              <strong className={styles.listTitle}>{row.name} {row.store ? `— فروشگاه: ${row.store.name}` : "— خریدار"}</strong>
              <StatusBadge status={row.status.toLowerCase()} label={STATUS_LABELS[row.status] ?? row.status} />
            </div>
            <span className={styles.listMeta}>
              {row.type} • اعضا: {toPersianDigits(row.membersCount)} • نشانی‌ها: {toPersianDigits(row.addressesCount)} • سفارش‌ها: {toPersianDigits(row.ordersCount)} • ثبت: {formatJalaliDate(row.createdAt)}
            </span>
            <span className={styles.listMeta}>شناسه ملی: {row.nationalId ?? "—"} • کد اقتصادی: {row.economicCode ?? "—"} • {row.phone ?? "—"} • {row.email ?? "—"}</span>
            <div className={styles.actionRow}>
              {row.status !== "ACTIVE" && <Button size="sm" onClick={() => setTarget({ id: row.id, name: row.name, status: "ACTIVE" })}>فعال‌سازی</Button>}
              {row.status !== "SUSPENDED" && <Button size="sm" variant="secondary" onClick={() => setTarget({ id: row.id, name: row.name, status: "SUSPENDED" })}>تعلیق حساب</Button>}
            </div>
          </div>
        ))}
      </div>
      {target && (
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>{target.status === "SUSPENDED" ? "تعلیق" : "فعال‌سازی"} سازمان «{target.name}»</h2>
          <Field label={target.status === "SUSPENDED" ? "دلیل تعلیق (الزامی)" : "توضیح (اختیاری)"} htmlFor="org-reason">
            <Input id="org-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <div className={styles.actionRow}>
            <Button onClick={() => void changeStatus()} disabled={busy}>{busy ? "در حال ذخیره..." : "تأیید"}</Button>
            <Button variant="secondary" onClick={() => { setTarget(null); setReason(""); }} disabled={busy}>انصراف</Button>
          </div>
        </div>
      )}
    </div>
  );
}
