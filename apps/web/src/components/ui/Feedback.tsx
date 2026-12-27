import type { ReactNode } from "react";
import styles from "./ui.module.css";
import { formatToman } from "@/lib/format/persian";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  const toneClass: Record<BadgeTone, string> = {
    neutral: styles.badgeNeutral,
    brand: styles.badgeBrand,
    success: styles.badgeSuccess,
    warning: styles.badgeWarning,
    danger: styles.badgeDanger,
    info: styles.badgeInfo,
  };
  return <span className={[styles.badge, toneClass[tone]].join(" ")}>{children}</span>;
}

/** Maps both blueprint keys and uppercase API enum values onto semantic badge tones. */
export function statusTone(status: string): BadgeTone {
  const normalized = status.toLocaleLowerCase("en-US");
  if (["delivered", "approved", "paid", "completed", "in_stock", "resolved", "active"].includes(normalized)) {
    return "success";
  }
  if (["pending_payment", "pending", "low_stock", "in_progress", "processing", "shipped", "pending_confirmation"].includes(normalized)) {
    return "warning";
  }
  if (["cancelled", "canceled", "rejected", "out_of_stock", "refunded", "inactive", "suspended"].includes(normalized)) {
    return "danger";
  }
  return "info";
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return <Badge tone={statusTone(status)}>{label}</Badge>;
}

export function EmptyState({
  title = "موردی یافت نشد",
  description = "با تغییر جست‌وجو یا فیلترها تلاش کنید.",
  action,
  icon = "⌕",
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  icon?: string;
}) {
  return (
    <div className={styles.stateBox}>
      <div className={styles.stateIcon} aria-hidden="true">{icon}</div>
      <strong className={styles.stateTitle}>{title}</strong>
      <p className={styles.stateBody}>{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  title = "بارگذاری با خطا روبه‌رو شد",
  description = "لطفاً اندکی بعد دوباره تلاش کنید.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.stateBox} role="alert">
      <div className={styles.stateIcon} aria-hidden="true">!</div>
      <strong className={styles.stateTitle}>{title}</strong>
      <p className={styles.stateBody}>{description}</p>
      {action}
    </div>
  );
}

export function LoadingState({ label = "در حال بارگذاری..." }: { label?: string }) {
  return (
    <div className={styles.stateBox} role="status" aria-live="polite">
      <div className={styles.skeleton} style={{ width: "8rem" }} />
      <p className={styles.stateBody}>{label}</p>
    </div>
  );
}

/** Accessible hover/focus tooltip for dense surfaces and charts. */
export function Tooltip({
  content,
  children,
}: {
  content: string;
  children: ReactNode;
}) {
  return (
    <span className={styles.tooltipWrap}>
      {children}
      <span className={styles.tooltipBubble} role="tooltip">{content}</span>
    </span>
  );
}

/** Meaningful loading placeholder that preserves the final layout geometry. */
export function Skeleton({
  lines = 3,
  label = "در حال بارگذاری...",
}: {
  lines?: number;
  label?: string;
}) {
  return (
    <div className={styles.skeletonText} role="status" aria-label={label} aria-live="polite">
      {Array.from({ length: lines }, (_, index) => (
        <span
          key={index}
          className={styles.skeletonLine}
          style={{ width: index === lines - 1 ? "62%" : "100%" }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 4, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className={styles.skeletonTable} role="status" aria-label="در حال بارگذاری جدول" aria-live="polite">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div key={rowIndex} style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: "var(--space-3)" }}>
          {Array.from({ length: columns }, (_, columnIndex) => (
            <span key={columnIndex} className={styles.skeletonLine} aria-hidden="true" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Disclosure({
  summary,
  children,
}: {
  summary: string;
  children: ReactNode;
}) {
  return (
    <details className={styles.disclosure}>
      <summary>{summary}</summary>
      <div className={styles.disclosureContent}>{children}</div>
    </details>
  );
}

export function PriceDisplay({
  amount,
  unit,
  size = "md",
}: {
  amount: number;
  unit?: string;
  size?: "md" | "lg";
}) {
  return (
    <span className={styles.price}>
      <span className={styles.priceAmount} style={size === "lg" ? { fontSize: "var(--text-2xl)" } : undefined}>
        {formatToman(amount)}
      </span>
      {unit && <span className={styles.priceUnit}>به ازای هر {unit}</span>}
    </span>
  );
}
