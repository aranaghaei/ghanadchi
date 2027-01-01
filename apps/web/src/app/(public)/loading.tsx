import styles from "./home-page.module.css";
import ui from "@/components/ui/ui.module.css";

/** Home-shaped skeleton so the loading state matches the real layout geometry. */
export default function PublicLoading() {
  return (
    <div className={styles.page} role="status" aria-label="در حال بارگذاری صفحه" aria-live="polite">
      <div className={styles.pageInner}>
        <div className={styles.hero} aria-hidden="true">
          <div className={styles.heroBanner} style={{ minHeight: "clamp(22rem, 38vw, 32rem)" }} />
          <div className={styles.roleRail}>
            <span className={ui.skeletonLine} style={{ width: "12rem" }} />
            <span className={ui.skeletonLine} style={{ width: "100%" }} />
          </div>
        </div>
        <div className={styles.section} aria-hidden="true">
          <div style={{ display: "grid", gap: "var(--space-3)", maxWidth: "30rem", marginBlockEnd: "var(--space-7)" }}>
            <span className={ui.skeletonLine} style={{ width: "6rem" }} />
            <span className={ui.skeletonLine} style={{ width: "95%", height: "1.4rem" }} />
            <span className={ui.skeletonLine} style={{ width: "70%" }} />
          </div>
          <div className={styles.categoryGrid} aria-hidden="true">
            {Array.from({ length: 4 }, (_, index) => (
              <span
                key={index}
                className={ui.skeletonLine}
                style={{ height: "8.5rem", borderRadius: "var(--radius-md)" }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
