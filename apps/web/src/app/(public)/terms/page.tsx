import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "قوانین و شرایط استفاده" };

const CLAUSES = [
  {
    title: "۱. پذیرش شرایط",
    body: "استفاده از رابط قنادچی به معنای آشنایی با ساختار نمایشی و محدودیت‌های اعلام‌شده در این سند است. این نسخه پیش‌نمایش رابط است و فاقد اثر حقوقی معامله می‌باشد.",
  },
  {
    title: "۲. حساب‌ها و نقش‌ها",
    body: "دسترسی‌ها بر اساس سه نقش خریدار، تأمین‌کننده و مدیریت تفکیک می‌شوند. هر کاربر تنها باید از ابزارهای متناسب با نقش خود استفاده کند و از اشتراک‌گذاری اطلاعات ورود خودداری نماید.",
  },
  {
    title: "۳. اطلاعات کالا و قیمت",
    body: "مشخصات، موجودی و پله‌های قیمتی نمایش‌داده‌شده در کاتالوگ فعلی، داده‌های نمایشی هستند و نباید مبنای تصمیم‌گیری تجاری یا ثبت سفارش واقعی قرار گیرند.",
  },
  {
    title: "۴. سفارش و پرداخت",
    body: "تا زمان پیاده‌سازی و اتصال سرویس‌های سفارش، پرداخت و صدور فاکتور، هیچ تراکنش مالی در این رابط ثبت نمی‌شود و سبد خرید تنها به‌صورت محلی در مرورگر ذخیره می‌گردد.",
  },
  {
    title: "۵. همکاری تأمین‌کنندگان",
    body: "ارسال اطلاعات صنفی و مدارک احراز هویت، تنها پس از اتصال سرویس پذیرش، مشمول بازبینی قرار می‌گیرد. در نسخه فعلی فرم‌ها صرفاً اعتبارسنجی محلی انجام می‌دهند.",
  },
  {
    title: "۶. به‌روزرسانی شرایط",
    body: "شرایط استفاده پس از راه‌اندازی سرویس‌های رسمی، متناسب با فرایندهای حقوقی و مقررات کسب‌وکار به‌روزرسانی و در همین صفحه منتشر خواهد شد.",
  },
];

export default function TermsPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "قوانین و شرایط" }]} />
        <PageTitle
          eyebrow="اسناد و مقررات"
          title="قوانین و شرایط استفاده"
          description="چارچوب کلی استفاده از رابط قنادچی و وضعیت فعلی اتصال سرویس‌ها."
        />
      </div>
      <div style={{ marginBlockStart: "var(--space-6)" }}><DemoNotice /></div>
      <div className={styles.article} style={{ marginBlockStart: "var(--space-5)" }}>
        {CLAUSES.map((clause) => (
          <section key={clause.title}>
            <h2>{clause.title}</h2>
            <p>{clause.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
