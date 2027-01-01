"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, LoadingState } from "@/components/ui/Feedback";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError } from "@/lib/api/client";
import { formatJalaliDateTime, toPersianDigits } from "@/lib/format/persian";
import { listNotifications, markAllNotificationsRead, markNotificationRead, type NotificationItem } from "@/lib/api/panel";
import styles from "./workspace.module.css";

export function NotificationsPanel({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listNotifications(unreadOnly);
      setItems(result.items);
      setUnreadCount(result.unreadCount);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت اعلان‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function markRead(item: NotificationItem) {
    if (item.readAt) return;
    setBusy(true);
    try {
      await markNotificationRead(item.id);
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "تغییر وضعیت اعلان ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function markAll() {
    setBusy(true);
    try {
      await markAllNotificationsRead();
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "علامت‌گذاری همه اعلان‌ها ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow={eyebrow} title={title} description={description} />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>اعلان‌های شما</h2>
            <p className={styles.panelSubtitle}>{toPersianDigits(unreadCount)} اعلان خوانده‌نشده</p>
          </div>
          <div className={styles.actionRow}>
            <Button variant="secondary" size="sm" onClick={() => setUnreadOnly((value) => !value)}>
              {unreadOnly ? "نمایش همه" : "فقط خوانده‌نشده‌ها"}
            </Button>
            <Button size="sm" onClick={() => void markAll()} disabled={busy || unreadCount === 0}>علامت‌گذاری همه</Button>
          </div>
        </div>
        {loading && <LoadingState label="در حال دریافت اعلان‌ها..." />}
        {!loading && items.length === 0 && <EmptyState title="اعلانی وجود ندارد" description="رویدادهای مهم سفارش، پرداخت و پشتیبانی اینجا نمایش داده می‌شوند." />}
        <div className={styles.guideList}>
          {items.map((item) => (
            <div key={item.id} className={styles.listItem}>
              <div className={styles.listHead}>
                <strong className={styles.listTitle}>{item.title}</strong>
                {!item.readAt && <Badge tone="info">جدید</Badge>}
              </div>
              {item.body && <p className={styles.listDescription}>{item.body}</p>}
              <div className={styles.actionRow}>
                <span className={styles.listMeta}>{formatJalaliDateTime(item.createdAt)}</span>
                {item.link && <Link href={item.link} className={styles.cellLink}>مشاهده</Link>}
                {!item.readAt && (
                  <button type="button" className={styles.cellLink} disabled={busy} onClick={() => void markRead(item)}>خوانده شد</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
