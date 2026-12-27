import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "مرکز راهنمایی" };

const TOPICS = [
  {
    title: "شروع خرید عمده",
    description: "جست‌وجو، فیلتر، مقایسه کالا و بررسی پله‌های قیمتی پیش از ثبت سفارش.",
    links: [
      { label: "نحوه همکاری و خرید", href: "/how-it-works" },
      { label: "جست‌وجوی پیشرفته", href: "/advanced-search" },
      { label: "مقایسه کالاها", href: "/compare" },
    ],
  },
  {
    title: "حساب و دسترسی",
    description: "ورود، عضویت، بازیابی رمز و تفاوت فضای خریدار با فضای تأمین‌کننده.",
    links: [
      { label: "ورود به حساب", href: "/login" },
      { label: "ثبت‌نام خریدار", href: "/register" },
      { label: "بازیابی گذرواژه", href: "/forgot-password" },
    ],
  },
  {
    title: "فروشندگان و تأمین‌کنندگان",
    description: "مراحل پذیرش، تعریف کالا، مدیریت موجودی و پیگیری سفارش‌های عمده.",
    links: [
      { label: "ثبت‌نام تأمین‌کننده", href: "/seller/register" },
      { label: "فضای تأمین‌کننده", href: "/seller" },
      { label: "پیشرفت پذیرش", href: "/seller/verification" },
    ],
  },
  {
    title: "پشتیبانی و ارتباطات",
    description: "پرسش‌های تکرارشونده، ثبت درخواست و آشنایی با خدمات جدید.",
    links: [
      { label: "سؤالات متداول", href: "/faq" },
      { label: "تماس با ما", href: "/contact" },
      { label: "تیکت‌های پشتیبانی خریدار", href: "/buyer/support" },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "مرکز راهنمایی" }]} />
        <PageTitle
          eyebrow="پشتیبانی و آموزش"
          title="مرکز راهنمایی قنادچی"
          description="بر اساس نقش خود، مسیر موردنظر را انتخاب کنید و به صفحه مربوطه بروید."
        />
      </div>

      <div className={styles.grid2} style={{ marginBlockStart: "var(--space-6)" }}>
        {TOPICS.map((topic) => (
          <section key={topic.title} className={styles.article}>
            <h2 style={{ marginBlockStart: 0 }}>{topic.title}</h2>
            <p>{topic.description}</p>
            <ul style={{ marginBlockStart: "var(--space-3)" }}>
              {topic.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} style={{ color: "var(--brand)", fontWeight: 700 }}>
                    {link.label} ←
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
