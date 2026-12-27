"use client";

import { Badge, EmptyState, ErrorState, Skeleton, Tooltip } from "./Feedback";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "./chart.module.css";

export interface ChartDatum {
  label: string;
  /** Relative index on a 0–100 scale from the source blueprint; never a live measurement. */
  value: number;
  /** Exact formatted value provided by the source, or an explicit unavailable label. */
  display: string;
}

/**
 * Horizontal bar visualization with scale, hover/focus tooltips and explicit
 * empty/loading/error states. Never fabricates values or implies real-time data.
 */
export function BarChart({
  data,
  demo = false,
  loading = false,
  error,
  onRetry,
  footnote,
}: {
  data: ChartDatum[];
  demo?: boolean | undefined;
  loading?: boolean | undefined;
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
  footnote?: string | undefined;
}) {
  if (error) {
    return (
      <ErrorState
        title="نمودار بارگذاری نشد"
        description={error}
        action={onRetry ? <button type="button" className="text-sm font-bold text-[var(--copper-dark)]" onClick={onRetry}>تلاش دوباره</button> : undefined}
      />
    );
  }

  if (loading) {
    return <Skeleton lines={4} label="در حال بارگذاری نمودار..." />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title="داده‌ای برای ترسیم نمودار در دسترس نیست"
        description="این نمودار به سرویس تحلیلی متصل نشده است؛ نبود داده با عدد صفر متفاوت است و نباید به‌عنوان عملکرد صفر تفسیر شود."
      />
    );
  }

  const max = Math.max(1, ...data.map((item) => Math.max(0, item.value)));
  const ticks = [0, 25, 50, 75, 100];

  return (
    <figure className={styles.frame} style={{ margin: 0 }}>
      <div className={styles.head}>
        {demo ? (
          <span className={styles.source}>
            <Badge tone="warning">داده نمونه</Badge>
            <span>برای پیش‌نمایش ساختار گزارش</span>
          </span>
        ) : (
          <span className={styles.source}>مقیاس نسبی بر اساس داده دریافتی</span>
        )}
      </div>

      <div className={styles.scale} aria-hidden="true">
        <span>محور شاخص</span>
        <div className={styles.ticks}>
          {ticks.map((tick) => <span key={tick}>{toPersianDigits(tick)}</span>)}
        </div>
      </div>

      <ul className={styles.list} aria-label="توزیع مقادیر نمودار">
        {data.map((item) => {
          const percent = Math.round((Math.max(0, item.value) / max) * 100);
          const tooltip = `${item.label}: ${item.display} · شاخص نسبی ${toPersianDigits(Math.round((Math.max(0, item.value) / max) * 100))} از ۱۰۰`;
          return (
            <li key={item.label} className={styles.row} tabIndex={0} aria-label={tooltip}>
              <span className={styles.label}>{item.label}</span>
              <Tooltip content={tooltip}>
                <span className={styles.track} aria-hidden="true">
                  <span className={styles.fill} style={{ width: `${percent}%` }} />
                </span>
              </Tooltip>
              <strong className={styles.value}>{item.display}</strong>
            </li>
          );
        })}
      </ul>

      {footnote && <figcaption className={styles.footnote}>{footnote}</figcaption>}
    </figure>
  );
}
