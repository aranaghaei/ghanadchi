import type { ReactNode } from "react";
import { Suspense } from "react";
import { PublicFooter } from "./PublicFooter";
import { PublicHeader } from "./PublicHeader";
import styles from "./layout.module.css";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.siteShell}>
      <Suspense fallback={<div style={{ minHeight: 120 }} />}>
        <PublicHeader />
      </Suspense>
      <main className={`${styles.main} pageEnter`}>{children}</main>
      <PublicFooter />
    </div>
  );
}

export function CommerceShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.siteShell}>
      <Suspense fallback={<div style={{ minHeight: 120 }} />}>
        <PublicHeader />
      </Suspense>
      <main className={`${styles.main} pageEnter`}>
        <div className={styles.container} style={{ paddingBlock: "var(--space-8)" }}>
          {children}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
