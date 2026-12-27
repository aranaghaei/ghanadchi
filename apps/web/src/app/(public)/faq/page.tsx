import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { FaqAccordion } from "./_components/FaqAccordion";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "سؤالات متداول" };

export default function FaqPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "سؤالات متداول" }]} />
        <PageTitle
          eyebrow="پاسخ‌های کوتاه"
          title="پرسش‌های متداول"
          description="پاسخ به سؤالات رایج درباره خرید عمده، مقایسه کالا، حساب‌های کاربری و پذیرش تأمین‌کنندگان."
        />
      </div>
      <div style={{ marginBlockStart: "var(--space-6)" }}>
        <FaqAccordion />
      </div>
      <div className={styles.infoPanel} style={{ marginBlockStart: "var(--space-8)" }}>
        <strong>پرسش دیگری دارید؟</strong>
        <p>از طریق صفحه تماس با ما، موضوع موردنظر خود را مطرح کنید یا راهنمایی کامل‌تر را در مرکز راهنمایی ببینید.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", marginBlockStart: "var(--space-4)" }}>
          <Link href="/contact" className={buttonClasses("primary", "sm")}>تماس با ما</Link>
          <Link href="/help" className={buttonClasses("secondary", "sm")}>مرکز راهنمایی</Link>
        </div>
      </div>
    </div>
  );
}
