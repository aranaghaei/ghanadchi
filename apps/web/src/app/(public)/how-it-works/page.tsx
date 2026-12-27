import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "نحوه همکاری و خرید" };

const STEPS = [
  {
    title: "شناسایی نیاز و جست‌وجو",
    body: "کالاها را بر اساس دسته‌بندی، برند یا مشخصات فنی در کاتالوگ بازار بیابید و فیلترهای حداقل سفارش و موجودی را بررسی کنید.",
  },
  {
    title: "مقایسه و استعلام شرایط",
    body: "پله‌های قیمتی، حداقل سفارش و مشخصات فنی را میان تأمین‌کنندگان مقایسه نمایید و پیش از سفارش، شرایط ارسال را استعلام کنید.",
  },
  {
    title: "ثبت سفارش و پیش‌فاکتور",
    body: "پس از اتصال سرویس سفارش، پیش‌فاکتور رسمی شامل مبلغ، وزن، نشانی تحویل و شرایط پرداخت در فضای خریدار در دسترس قرار می‌گیرد.",
  },
  {
    title: "تأیید، آماده‌سازی و ارسال",
    body: "تأمین‌کننده موجودی را تأیید و محموله را آماده می‌کند؛ وضعیت آماده‌سازی و تحویل به حمل‌ونقل در پیگیری سفارش نمایش داده می‌شود.",
  },
  {
    title: "تحویل و پشتیبانی پس از فروش",
    body: "پس از تحویل، امکان ثبت بازخورد و در صورت بروز اختلاف، ارسال تیکت پشتیبانی یا درخواست بررسی وجود دارد.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "نحوه همکاری" }]} />
        <PageTitle
          eyebrow="راهنمای معاملات عمده"
          title="از جست‌وجو تا تحویل، گام‌به‌گام"
          description="مراحل استاندارد خرید و فروش عمده در قنادچی و انتظارات هر یک از طرفین معامله."
        />
      </div>

      <div className={styles.timeline} style={{ marginBlockStart: "var(--space-6)" }}>
        {STEPS.map((step, index) => (
          <div key={step.title} className={styles.timelineItem}>
            <span className={styles.timelineIndex}>{index + 1}</span>
            <div>
              <h2 style={{ fontSize: "var(--text-base)" }}>{step.title}</h2>
              <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)", fontSize: "var(--text-sm)", lineHeight: 1.9 }}>
                {step.body}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.grid2} style={{ marginBlockStart: "var(--space-8)" }}>
        <div className={styles.article}>
          <h2 style={{ marginBlockStart: 0 }}>پیش از ثبت سفارش چه بررسی کنیم؟</h2>
          <ul>
            <li>حداقل مقدار سفارش و پله قیمتی متناسب با حجم مصرف کارگاه</li>
            <li>شرایط نگهداری ویژه کالاهای حساس به دما مانند خامه و شکلات</li>
            <li>زمان تقریبی آماده‌سازی و هزینه حمل به شهر مقصد</li>
            <li>مهلت پرداخت و امکان صدور فاکتور رسمی کسب‌وکار</li>
          </ul>
        </div>
        <div className={styles.article}>
          <h2 style={{ marginBlockStart: 0 }}>برای تأمین‌کنندگان</h2>
          <ul>
            <li>تکمیل اطلاعات صنفی و ارسال مدارک احراز هویت</li>
            <li>تعریف دقیق مشخصات، واحد اندازه‌گیری و پله‌های قیمتی</li>
            <li>به‌روزرسانی موجودی انبار و حداقل سفارش هر کالا</li>
            <li>پیگیری سفارش‌های تأییدشده و هماهنگی ارسال</li>
          </ul>
        </div>
      </div>

      <div style={{ marginBlockStart: "var(--space-8)" }}>
        <Alert tone="warning" title="وضعیت فعلی سرویس">
          این صفحه چرخه کاری موردنظر را توضیح می‌دهد. ثبت سفارش، پرداخت، صدور فاکتور و پیگیری واقعی هنوز به سرویس بک‌اند متصل نشده است و در پیش‌نمایش فعلی هیچ تراکنشی انجام نمی‌شود.
        </Alert>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", marginBlockStart: "var(--space-6)" }}>
        <Link href="/marketplace" className={buttonClasses("primary")}>معرفی کامل بازار</Link>
        <Link href="/faq" className={buttonClasses("secondary")}>سؤالات متداول</Link>
        <Link href="/seller/register" className={buttonClasses("accent")}>ثبت‌نام تأمین‌کننده</Link>
      </div>
    </div>
  );
}
