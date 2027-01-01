import type { ReactNode } from "react";
import styles from "./ui.module.css";
import { DEMO_NOTICE } from "@/lib/format/persian";

export function Card({
  children,
  padded = true,
  hover = false,
  className = "",
}: {
  children: ReactNode;
  padded?: boolean;
  hover?: boolean;
  className?: string;
}) {
  return (
    <div
      className={[styles.card, padded ? styles.cardPad : "", hover ? styles.cardHover : "", className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.sectionHeading}>
      <div>
        {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
        <h2 className={styles.sectionTitle}>{title}</h2>
        {subtitle && <p className={styles.sectionSubtitle}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className={`${styles.sectionHeading} pageEnter`}>
      <div>
        {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
        <h1 className={styles.pageTitle}>{title}</h1>
        {description && <p className={styles.pageDescription}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string | undefined;
}) {
  return (
    <Card>
      <div className={styles.statTile}>
        <span className={styles.statLabel}>{label}</span>
        <strong className={styles.statValue}>{value}</strong>
        {detail && <span className={styles.statDetail}>{detail}</span>}
      </div>
    </Card>
  );
}

export type AlertTone = "info" | "success" | "warning" | "danger" | "neutral";

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
}) {
  const toneClass: Record<AlertTone, string> = {
    info: styles.alertInfo,
    success: styles.alertSuccess,
    warning: styles.alertWarning,
    danger: styles.alertDanger,
    neutral: styles.alertNeutral,
  };
  return (
    <div className={[styles.alert, toneClass[tone]].join(" ")} role={tone === "danger" ? "alert" : "status"}>
      <div>
        {title && <strong style={{ display: "block" }}>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

export function DemoNotice({ text = DEMO_NOTICE }: { text?: string }) {
  return <Alert tone="warning" title="پیش‌نمایش رابط">{text}</Alert>;
}
