import { Skeleton, SkeletonTable } from "@/components/ui/Feedback";
import styles from "./commerce.module.css";

export default function CommerceLoading() {
  return (
    <div className={`${styles.page} pageEnter`} role="status" aria-label="در حال بارگذاری" aria-live="polite">
      <div style={{ maxWidth: "32rem", marginBlockEnd: "var(--space-5)" }}>
        <Skeleton lines={2} label="در حال بارگذاری صفحه" />
      </div>
      <div className={styles.layout}>
        <div className={styles.panel}>
          <SkeletonTable rows={3} columns={2} />
        </div>
        <div className={styles.summary}>
          <Skeleton lines={4} label="در حال بارگذاری خلاصه سفارش" />
        </div>
      </div>
    </div>
  );
}
