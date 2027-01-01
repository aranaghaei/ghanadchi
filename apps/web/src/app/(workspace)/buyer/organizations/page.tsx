"use client";

import { useEffect, useState } from "react";
import { LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import styles from "@/components/workspace/workspace.module.css";

type Membership = { id: string; role: string; status: string; organizationId: string; organization: { id: string; name: string; type: string; status: string } };

export default function BuyerOrganizationsPage() {
  const [items, setItems] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<{ items: Membership[] }>("/organizations")
      .then((result) => { if (active) setItems(result.items ?? []); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت سازمان‌ها ناموفق بود."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="فضای خریدار · ساختار" title="سازمان‌ها" description="سازمان‌هایی که عضویت فعال در آن‌ها دارید. هر سازمان داده‌های سفارش، نشانی و مالی مستقل دارد." />
      {error && <Alert tone="danger">{error}</Alert>}
      {loading && <LoadingState label="در حال دریافت سازمان‌ها..." />}
      {!loading && items.length === 0 && <Alert tone="info">هیچ سازمانی یافت نشد. برای شروع خرید، از صفحه تعیین فضای کاری یک سازمان بسازید.</Alert>}
      {items.map((membership) => (
        <div key={membership.id} className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>{membership.organization.name}</h2>
              <p className={styles.panelSubtitle}>نقش شما: {membership.role} • شناسه سازمان: <span dir="ltr">{membership.organizationId.slice(0, 8)}</span></p>
            </div>
            <StatusBadge status={membership.organization.status.toLowerCase()} label={membership.organization.status === "ACTIVE" ? "فعال" : membership.organization.status === "PENDING" ? "در انتظار تأیید" : membership.organization.status} />
          </div>
          <div className={styles.detailList}>
            <div className={styles.detailRow}><span className={styles.detailLabel}>نوع سازمان</span><span>{membership.organization.type}</span></div>
            <div className={styles.detailRow}><span className={styles.detailLabel}>وضعیت عضویت</span><span>{membership.status === "ACTIVE" ? "فعال" : membership.status}</span></div>
          </div>
        </div>
      ))}
    </div>
  );
}
