import type { ReactNode } from "react";
import styles from "./layout.module.css";
import { BrandLogo } from "@/components/brand/BrandLogo";

const HIGHLIGHTS = [
  "ورود و عضویت با شماره همراه ایرانی و تأیید رمز یک‌بارمصرف",
  "دسترسی جداگانه به فضای خریدار، تأمین‌کننده و مدیریت",
  "پشتیبانی از سازمان‌ها و نشانی‌های تجاری",
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.authShell}>
      <aside className={styles.authAside}>
        <BrandLogo size="auth" className={styles.authBrandAside} />

        <div>
          <h1 className={styles.authAsideTitle}>
            خرید عمده مواد قنادی
            <br />
            با اطمینان حرفه‌ای
          </h1>
          <p style={{ marginBlockStart: "var(--space-4)", color: "#e8dfd2", fontSize: "var(--text-sm)", lineHeight: 1.9 }}>
            حساب کسب‌وکار خود را بسازید و به شبکه تأمین‌کنندگان و خریداران صنعت شیرینی‌پزی ایران بپیوندید.
          </p>
          <ul className={styles.authAsideList} style={{ marginBlockStart: "var(--space-6)" }}>
            {HIGHLIGHTS.map((item) => (
              <li key={item} style={{ display: "flex", gap: "0.6rem" }}>
                <span aria-hidden="true">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p style={{ fontSize: "var(--text-xs)", color: "#c9a24d" }}>
          بازار اختصاصی کسب‌وکارهای قنادی، شیرینی‌پزی و نانوایی
        </p>
      </aside>

      <main className={styles.authMain}>
        <div className={styles.authCard}>
          <div style={{ marginBlockEnd: "var(--space-5)", textAlign: "center" }}>
            <BrandLogo size="auth" priority />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
