"use client";

import { useState } from "react";
import styles from "../../public-pages.module.css";

const GROUPS = [
  {
    title: "خرید و کاتالوگ",
    items: [
      {
        q: "آیا می‌توانم پیش از ثبت سفارش، قیمت پله‌ای و حداقل سفارش را ببینم؟",
        a: "بله. در صفحه جزئیات هر کالا، جدول پله‌های قیمتی، حداقل سفارش و موجودی نمایشی نشان داده می‌شود تا پیش از اقدام، شرایط خرید روشن باشد.",
      },
      {
        q: "چگونه کالاها را با یکدیگر مقایسه کنم؟",
        a: "از دکمه مقایسه روی کارت هر کالا یا صفحه جزئیات استفاده کنید. تا ۴ کالا را می‌توانید هم‌زمان در صفحه مقایسه کنار هم ببینید.",
      },
      {
        q: "آیا امکان ثبت سفارش واقعی در نسخه فعلی وجود دارد؟",
        a: "خیر. نسخه حاضر پیش‌نمایش رابط است؛ سبد و مقایسه فقط در مرورگر شما ذخیره می‌شوند و هیچ سفارش یا پرداختی به بک‌اند ارسال نمی‌گردد.",
      },
    ],
  },
  {
    title: "حساب و نقش‌ها",
    items: [
      {
        q: "تفاوت حساب خریدار و حساب تأمین‌کننده چیست؟",
        a: "خریداران برای جست‌وجو، مقایسه، سبد و پیگیری سفارش‌ها از فضای خریدار استفاده می‌کنند. تأمین‌کنندگان پس از احراز هویت، کالا، موجودی، قیمت و سفارش‌های دریافتی را در فضای فروشگاه مدیریت می‌نمایند.",
      },
      {
        q: "شماره همراه خارج از ایران قابل استفاده است؟",
        a: "فرم‌های فعلی برای شماره همراه ۱۱ رقمی ایرانی (۰۹۱۲۳۴۵۶۷۸۹) اعتبارسنجی می‌شوند.",
      },
    ],
  },
  {
    title: "تأمین‌کنندگان و پذیرش",
    items: [
      {
        q: "برای همکاری به‌عنوان تأمین‌کننده چه اطلاعاتی لازم است؟",
        a: "اطلاعات کسب‌وکار، نام رسمی، کد اقتصادی یا شناسه ملی، نشانی، شهر فعالیت و مدارک صنفی برای بازبینی تیم مدیریت.",
      },
      {
        q: "پس از ارسال درخواست پذیرش، چه اتفاقی می‌افتد؟",
        a: "درخواست در صف بررسی احراز هویت قرار می‌گیرد و وضعیت آن در صفحه پیشرفت پذیرش نمایش داده می‌شود. پس از اتصال سرویس‌ها، نتیجه بررسی به‌صورت رسمی اعلام خواهد شد.",
      },
    ],
  },
];

export function FaqAccordion() {
  const [openKey, setOpenKey] = useState<string | null>(GROUPS[0]?.items[0]?.q ?? null);

  return (
    <div style={{ display: "grid", gap: "var(--space-8)" }}>
      {GROUPS.map((group) => (
        <section key={group.title}>
          <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-4)" }}>{group.title}</h2>
          <div style={{ display: "grid", gap: "var(--space-2)" }}>
            {group.items.map((item) => {
              const isOpen = openKey === item.q;
              return (
                <div key={item.q} className={styles.accordionItem}>
                  <button
                    type="button"
                    className={styles.accordionButton}
                    aria-expanded={isOpen}
                    onClick={() => setOpenKey(isOpen ? null : item.q)}
                  >
                    <span>{item.q}</span>
                    <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen && <div className={styles.accordionPanel}>{item.a}</div>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
