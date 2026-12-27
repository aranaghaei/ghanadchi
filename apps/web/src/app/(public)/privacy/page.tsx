import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "حریم خصوصی" };

const SECTIONS = [
  {
    title: "داده‌های ذخیره‌شده در نسخه فعلی",
    body: "سبد خرید، فهرست علاقه‌مندی‌ها و فهرست مقایسه صرفاً در حافظه محلی مرورگر شما ذخیره می‌شوند و به هیچ سروری ارسال نمی‌گردند.",
  },
  {
    title: "اطلاعات واردشده در فرم‌ها",
    body: "فرم‌های تماس، ورود، عضویت و ثبت‌نام تأمین‌کننده در این نسخه تنها اعتبارسنجی محلی انجام می‌دهند و داده‌های آن‌ها ذخیره یا ارسال نمی‌شود.",
  },
  {
    title: "اطلاعات کسب‌وکار در آینده",
    body: "پس از اتصال سرویس‌های بک‌اند، اطلاعات هویتی، نشانی و اسناد صنفی تنها برای احراز هویت، مدیریت حساب و اجرای معاملات استفاده خواهند شد و شرایط کامل در این سند به‌روزرسانی می‌شود.",
  },
  {
    title: "کنترل کاربر",
    body: "می‌توانید در هر زمان داده‌های محلی رابط را با پاک‌سازی حافظه مرورگر حذف کنید. تا زمان اتصال سرویس حساب‌ها، امکان بازیابی یا حذف داده از سمت سرور وجود ندارد.",
  },
];

export default function PrivacyPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "حریم خصوصی" }]} />
        <PageTitle
          eyebrow="حفاظت از اطلاعات"
          title="حریم خصوصی"
          description="توضیح وضعیت فعلی داده‌ها و محدودیت‌های ذخیره‌سازی در پیش‌نمایش رابط."
        />
      </div>
      <div style={{ marginBlockStart: "var(--space-6)" }}><DemoNotice /></div>
      <div className={styles.article} style={{ marginBlockStart: "var(--space-5)" }}>
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
