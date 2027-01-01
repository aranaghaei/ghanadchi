"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, LoadingState, StatusBadge } from "@/components/ui/Feedback";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { formatJalaliDateTime } from "@/lib/format/persian";
import { TICKET_CATEGORY_LABELS, TICKET_STATUS_LABELS, supportBase, type TicketSummary } from "@/lib/api/panel";
import styles from "./workspace.module.css";

export function TicketInbox({ scope, eyebrow, title, description }: { scope: "buyer" | "seller"; eyebrow: string; title: string; description: string }) {
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supportPath = `/${scope}/support`;

  useEffect(() => {
    let active = true;
    apiRequest<TicketSummary[]>(supportBase(scope))
      .then((items) => { if (active) setTickets(Array.isArray(items) ? items : []); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت پیام‌ها ناموفق بود."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope]);

  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={<Link href={supportPath} className={styles.cellLink}>تیکت‌های پشتیبانی</Link>}
      />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>مکالمات پشتیبانی</h2>
            <p className={styles.panelSubtitle}>هر تیکت یک رشته گفت‌وگو با کارشناسان است.</p>
          </div>
        </div>
        {loading && <LoadingState label="در حال دریافت پیام‌ها..." />}
        {!loading && tickets.length === 0 && <EmptyState title="پیامی وجود ندارد" description="برای شروع گفت‌وگو یک تیکت پشتیبانی ثبت کنید." />}
        <div className={styles.guideList}>
          {tickets.map((ticket) => (
            <Link key={ticket.id} href={`${supportPath}?ticket=${ticket.id}`} className={styles.listItem}>
              <div className={styles.listHead}>
                <strong className={styles.listTitle}>{ticket.subject}</strong>
                <StatusBadge status={ticket.status.toLowerCase()} label={TICKET_STATUS_LABELS[ticket.status] ?? ticket.status} />
              </div>
              <span className={styles.listMeta}>{ticket.ticketNumber} • {TICKET_CATEGORY_LABELS[ticket.category] ?? ticket.category} • {formatJalaliDateTime(ticket.updatedAt)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
