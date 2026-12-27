import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle, StatTile } from "@/components/ui/Surface";
import { ContactForm } from "./_components/ContactForm";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "تماس با ما" };

export default function ContactPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "تماس با ما" }]} />
        <PageTitle
          eyebrow="ارتباط با تیم قنادچی"
          title="در خدمت کسب‌وکارهای صنعت قنادی"
          description="برای استعلام کالا، همکاری تأمین‌کنندگان یا پشتیبانی، پیام خود را آماده کنید."
        />
      </div>

      <div className={styles.grid2} style={{ marginBlockStart: "var(--space-6)" }}>
        <div style={{ display: "grid", gap: "var(--space-4)", alignContent: "start" }}>
          <div className={styles.article}>
            <h2 style={{ marginBlockStart: 0 }}>اطلاعات ارتباطی نمایشی</h2>
            <p>نشانی، شماره تلفن و ایمیل زیر صرفاً برای نمایش ساختار صفحه هستند و یک کانال ارتباطی فعال محسوب نمی‌شوند.</p>
            <ul>
              <li>شهر: تهران، ایران</li>
              <li>ساعات پاسخگویی نمونه: شنبه تا چهارشنبه، ۹ تا ۱۷</li>
              <li>ایمیل نمونه: support@ghanadchi.ir</li>
            </ul>
          </div>
          <div className={styles.statRow}>
            <StatTile label="مسیر پشتیبانی" value="تیکت" detail="پس از اتصال سرویس پشتیبانی" />
            <StatTile label="استعلام تأمین" value="پیام" detail="فرم همین صفحه" />
          </div>
        </div>
        <ContactForm />
      </div>
    </div>
  );
}
