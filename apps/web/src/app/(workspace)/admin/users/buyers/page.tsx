"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDate, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type BuyerRow = {
  id: string; name: string; legalName: string | null; type: string; status: string; email: string | null; phone: string | null; createdAt: string;
  ordersCount: number; membersCount: number;
  owner: { id: string; displayName: string | null; firstName: string | null; lastName: string | null; email: string | null; phone: string | null } | null;
};
const STATUS_LABELS: Record<string, string> = { PENDING: "در انتظار", ACTIVE: "فعال", SUSPENDED: "تعلیق‌شده", REJECTED: "ردشده", ARCHIVED: "بایگانی" };

export default function AdminBuyersPage() {
  const [items, setItems] = useState<BuyerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      const result = await apiRequest<{ items: BuyerRow[]; total: number }>(`/admin/buyers?${params.toString()}`);
      setItems(result.items ?? []);
      setTotal(result.total ?? 0);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت خریداران ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · خریداران" title="مدیریت خریداران" description={`${toPersianDigits(total)} سازمان خریدار ثبت شده است.`} />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className={styles.panel}>
        <div className={styles.formGrid}>
          <Field label="جست‌وجو" htmlFor="buyer-search"><Input id="buyer-search" value={search} placeholder="نام، ایمیل یا تلفن" onChange={(event) => setSearch(event.target.value)} /></Field>
          <Field label="وضعیت حساب" htmlFor="buyer-status">
            <Select id="buyer-status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">همه</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <div className={styles.actionRow}><Button size="sm" onClick={() => void load()}>اعمال فیلتر</Button></div>
        </div>
        {loading && <LoadingState label="در حال دریافت خریداران..." />}
        {!loading && items.length === 0 && <p className={styles.panelSubtitle}>خریداری با این فیلتر یافت نشد.</p>}
        {!loading && items.map((row) => (
          <div key={row.id} className={styles.listItem}>
            <div className={styles.listHead}>
              <strong className={styles.listTitle}>{row.name}</strong>
              <StatusBadge status={row.status.toLowerCase()} label={STATUS_LABELS[row.status] ?? row.status} />
            </div>
            <span className={styles.listMeta}>
              مالک: {row.owner?.displayName || [row.owner?.firstName, row.owner?.lastName].filter(Boolean).join(" ") || row.owner?.phone || "—"} • سفارش‌ها: {toPersianDigits(row.ordersCount)} • اعضا: {toPersianDigits(row.membersCount)} • عضویت از {formatJalaliDate(row.createdAt)}
            </span>
            <span className={styles.listMeta}>{row.type} • {row.phone ?? "—"} • {row.email ?? "—"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
