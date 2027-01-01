"use client";

import { useState } from "react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Navigation";
import styles from "../marketplace-page.module.css";

const FLOWS = {
  buyer: {
    label: "مسیر خریدار",
    cta: { href: "/products", label: "مشاهده کاتالوگ کالاها" },
    steps: [
      { title: "جست‌وجو و مقایسه", body: "کالاها را بر اساس دسته، برند، تأمین‌کننده، بازه قیمت و ویژگی‌ها فیلتر کنید و تا ۴ محصول را هم‌زمان مقایسه نمایید." },
      { title: "بررسی قیمت پله‌ای و حداقل سفارش", body: "قیمت هر واحد بر اساس تعداد سفارش و حداقل خرید هر تأمین‌کننده پیش از ثبت سفارش مشخص است." },
      { title: "ثبت سفارش در سبد", body: "مقادیر مورد نیاز را به سبد خرید اضافه کنید؛ قیمت پله‌ای و حداقل سفارش روی سرور کنترل می‌شود." },
      { title: "پیگیری تأمین و ارسال", body: "وضعیت پرداخت، آماده‌سازی و ارسال در پنل خریدار و فروشنده نمایش داده می‌شود." },
    ],
  },
  seller: {
    label: "مسیر تأمین‌کننده",
    cta: { href: "/seller/register", label: "شروع ثبت‌نام تأمین‌کننده" },
    steps: [
      { title: "ثبت کسب‌وکار و اطلاعات شرکت", body: "اطلاعات صنفی، نشانی و مدارک لازم برای احراز هویت تأمین‌کننده را تکمیل کنید." },
      { title: "بازبینی احراز هویت", body: "پس از بررسی مدارک توسط تیم مدیریت، وضعیت تأیید فروشگاه به‌روزرسانی می‌شود." },
      { title: "تعریف کالا و قیمت پله‌ای", body: "مشخصات، موجودی، حداقل سفارش و پله‌های قیمتی عمده را برای هر کالا تنظیم نمایید." },
      { title: "دریافت و آماده‌سازی سفارش", body: "سفارش‌های تأییدشده را در داشبورد فروشگاه پیگیری و برای ارسال آماده کنید." },
    ],
  },
} as const;

export function MarketplaceFlow() {
  const [active, setActive] = useState<keyof typeof FLOWS>("buyer");
  const flow = FLOWS[active];

  return (
    <div className={styles.flow}>
      <div>
        <h2 style={{ fontSize: "var(--text-2xl)" }}>چگونه قنادچی کار می‌کند؟</h2>
        <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>
          یک مسیر شفاف برای خرید و فروش عمده میان کسب‌وکارهای حرفه‌ای صنعت قنادی.
        </p>
        <div style={{ marginBlockStart: "var(--space-5)" }}>
          <Tabs
            tabs={Object.entries(FLOWS).map(([key, value]) => ({ id: key, label: value.label }))}
            active={active}
            onChange={(id) => setActive(id as keyof typeof FLOWS)}
          />
        </div>
        <ol className={styles.steps} style={{ marginBlockStart: "var(--space-5)" }}>
          {flow.steps.map((step, index) => (
            <li key={step.title} className={[styles.step, index === 0 ? styles.stepActive : ""].join(" ")}>
              <span className={styles.stepNumber}>{index + 1}</span>
              <div>
                <strong>{step.title}</strong>
                <p style={{ marginBlockStart: "var(--space-1)", fontSize: "var(--text-sm)", color: "var(--foreground-muted)" }}>
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <Link href={flow.cta.href} className={buttonClasses("primary", "lg")} style={{ marginBlockStart: "var(--space-5)" }}>
          {flow.cta.label}
        </Link>
      </div>

      <div className={styles.trustGrid}>
        <div className={styles.panel}>
          <h3>شفافیت در معامله عمده</h3>
          <ul>
            <li>نمایش حداقل سفارش و پله‌های قیمتی پیش از اقدام به خرید</li>
            <li>مشخص بودن شهر تأمین‌کننده و شرایط ارسال</li>
            <li>جدا بودن فضای مدیریت، خریدار و تأمین‌کننده</li>
          </ul>
        </div>
        <div className={styles.panel}>
          <h3>محاسبه قیمت و موجودی</h3>
          <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>
            قیمت پله‌ای در سبد خرید و ثبت سفارش سمت سرور محاسبه می‌شود و قیمت ارسالی از مرورگر مبنای
            محاسبه نیست. موجودی قابل سفارش از انبارهای فعال فروشنده خوانده می‌شود.
          </p>
        </div>
      </div>
    </div>
  );
}
