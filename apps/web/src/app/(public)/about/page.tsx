import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle, StatTile } from "@/components/ui/Surface";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "درباره قنادچی" };

export default function AboutPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "درباره قنادچی" }]} />
        <PageTitle
          eyebrow="مأموریت ما"
          title="بازاری تخصصی برای صنعت قنادی ایران"
          description="قنادچی بستری است برای ارتباط متمرکز، شفاف و حرفه‌ای میان کارگاه‌ها، قنادی‌ها، نانوایی‌ها و تأمین‌کنندگان مواد اولیه."
        />
      </div>

      <div className={styles.article} style={{ marginBlockStart: "var(--space-6)" }}>
        <h2 style={{ marginBlockStart: 0 }}>چرا بازار تخصصی؟</h2>
        <p>
          خرید عمده مواد اولیه قنادی نیازمند آگاهی از کیفیت، شرایط نگهداری، حداقل سفارش و پله‌های قیمتی است.
          پراکندگی اطلاعات میان تأمین‌کنندگان، تصمیم‌گیری را برای کسب‌وکارهای کوچک و متوسط دشوار می‌سازد.
          قنادچی با گردآوری اطلاعات استاندارد کالاها و تفکیک نقش‌های خریدار، تأمین‌کننده و مدیریت، این مسیر را ساده‌تر می‌کند.
        </p>
        <h3>ارزشمندترین اصول ما</h3>
        <ul>
          <li>شفافیت در نمایش قیمت واحد، پله‌های عمده و حداقل مقدار سفارش</li>
          <li>تفکیک واضح فضای کاری هر نقش و کنترل دسترسی متناسب با آن</li>
          <li>پشتیبانی از زبان فارسی، تقویم جلالی و قالب‌های ایرانی برای کسب‌وکارها</li>
          <li>رابط کاربری واکنش‌گرا برای استفاده در کارگاه، انبار و دفتر فروش</li>
        </ul>
        <p style={{ color: "var(--brand)", fontWeight: 700, marginBlockStart: "var(--space-4)" }}>
          نسخه فعلی، پیش‌نمایش رابط کاربری است و هنوز به سرویس‌های معاملاتی بک‌اند متصل نشده است.
        </p>
      </div>

      <div className={styles.statRow} style={{ marginBlockStart: "var(--space-6)" }}>
        <StatTile label="دسته کالایی نمونه" value="۸ دسته" />
        <StatTile label="تأمین‌کننده نمونه" value="۵ مورد" />
        <StatTile label="نقش‌های فضای کاری" value="۳ نقش" />
        <StatTile label="زبان رابط" value="فارسی، راست‌به‌چپ" />
      </div>

      <div style={{ marginBlockStart: "var(--space-6)" }}><DemoNotice /></div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", marginBlockStart: "var(--space-6)" }}>
        <Link href="/marketplace" className={buttonClasses("primary")}>معرفی بازار</Link>
        <Link href="/contact" className={buttonClasses("secondary")}>ارتباط با ما</Link>
      </div>
    </div>
  );
}
