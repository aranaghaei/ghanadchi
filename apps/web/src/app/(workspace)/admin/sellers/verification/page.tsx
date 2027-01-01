"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { API_BASE_URL, ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDate } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type VerificationRow = {
  id: string; type: string; status: string; referenceCode: string | null; submittedAt: string | null; reviewedAt: string | null; rejectionReason: string | null; createdAt: string;
  organization: { id: string; name: string; legalName: string | null; type: string; status: string; nationalId: string | null; registrationNo: string | null; economicCode: string | null; email: string | null; phone: string | null; store: { id: string; name: string; status: string } | null };
  createdBy: { displayName: string | null; firstName: string | null; lastName: string | null; email: string | null; phone: string | null };
  documents: Array<{ id: string; documentType: string; originalName: string; mimeType: string; fileSize: string; isApproved: boolean | null; reviewNote: string | null }>;
};
const STATUS_LABELS: Record<string, string> = { PENDING: "در انتظار بررسی", UNDER_REVIEW: "در حال بررسی", APPROVED: "تأییدشده", REJECTED: "ردشده", EXPIRED: "منقضی" };

export default function AdminSellerVerificationPage() {
  const [items, setItems] = useState<VerificationRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; decision: "APPROVE" | "REJECT"; name: string } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      const result = await apiRequest<{ items: VerificationRow[] }>(`/admin/sellers/verifications?${params.toString()}`);
      setItems(result.items ?? []);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت درخواست‌های احراز هویت ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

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
      await apiRequest(`/admin/sellers/verifications/${target.id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision: target.decision, reason: reason.trim() || undefined }),
      });
      setNotice(target.decision === "APPROVE" ? `درخواست «${target.name}» تأیید شد.` : `درخواست «${target.name}» رد شد.`);
      setTarget(null);
      setReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "ثبت نتیجه بررسی ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="مدیریت پلتفرم · احراز هویت" title="بررسی درخواست‌های فروشندگان" description="مشاهده درخواست‌های عضویت فروشندگان، بررسی مدارک و تأیید یا رد." />
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>درخواست‌ها</h2>
          <Select aria-label="فیلتر وضعیت" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">همه</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>
        {loading && <LoadingState label="در حال دریافت درخواست‌ها..." />}
        {!loading && items.length === 0 && <p className={styles.panelSubtitle}>درخواستی با این فیلتر وجود ندارد.</p>}
        {!loading && items.map((row) => (
          <div key={row.id} className={styles.listItem}>
            <div className={styles.listHead}>
              <strong className={styles.listTitle}>{row.organization.name} — {row.type}</strong>
              <StatusBadge status={row.status.toLowerCase()} label={STATUS_LABELS[row.status] ?? row.status} />
            </div>
            <span className={styles.listMeta}>
              متقاضی: {row.createdBy.displayName || [row.createdBy.firstName, row.createdBy.lastName].filter(Boolean).join(" ") || row.createdBy.phone || "—"} • ثبت: {formatJalaliDate(row.createdAt)}
              {row.submittedAt ? ` • ارسال: ${formatJalaliDate(row.submittedAt)}` : ""}
            </span>
            <span className={styles.listMeta}>
              وضعیت سازمان: {row.organization.status} • فروشگاه: {row.organization.store ? `${row.organization.store.name} (${row.organization.store.status})` : "ندارد"} • شناسه ملی: {row.organization.nationalId ?? "—"} • کد اقتصادی: {row.organization.economicCode ?? "—"} • {row.organization.phone ?? "—"}
            </span>
            <span className={styles.listMeta}>مدارک: {row.documents.length === 0 ? "بدون مدرک" : row.documents.map((doc) => `${doc.documentType} (${doc.originalName}، ${(Number(doc.fileSize) / 1024).toFixed(0)}KB)`).join(" | ")}</span>
            {row.documents.length > 0 && (
              <div className={styles.actionRow}>
                {row.documents.map((doc) => (
                  <a key={doc.id} className={styles.cellLink} href={`${API_BASE_URL}/admin/sellers/verifications/${row.id}/documents/${doc.id}/download`} target="_blank" rel="noreferrer">دریافت مدرک: {doc.originalName}</a>
                ))}
              </div>
            )}
            {row.rejectionReason && <span className={styles.listMeta}>دلیل رد: {row.rejectionReason}</span>}
            {["PENDING", "UNDER_REVIEW"].includes(row.status) && (
              <div className={styles.actionRow}>
                <Button size="sm" onClick={() => { setTarget({ id: row.id, decision: "APPROVE", name: row.organization.name }); setReason(""); }}>تأیید فروشنده</Button>
                <Button size="sm" variant="secondary" onClick={() => { setTarget({ id: row.id, decision: "REJECT", name: row.organization.name }); setReason(""); }}>رد درخواست</Button>
              </div>
            )}
          </div>
        ))}
      </div>
      {target && (
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>{target.decision === "APPROVE" ? "تأیید" : "رد"} درخواست «{target.name}»</h2>
          <Field label={target.decision === "REJECT" ? "دلیل رد (الزامی)" : "توضیح (اختیاری)"} htmlFor="verification-reason">
            <Input id="verification-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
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
