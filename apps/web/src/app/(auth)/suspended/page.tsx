import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "حساب تعلیق‌شده" };

export default function SuspendedPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>دسترسی این حساب موقتاً تعلیق شده است</h1>
      <p className={styles.subtitle}>
        حساب کاربری شما توسط مدیریت پلتفرم به حالت تعلیق درآمده و همه نشست‌های فعال آن پایان یافته است.
      </p>
      <div className={styles.form} style={{ marginBlockStart: 0 }}>
        <Alert tone="danger" title="محدودیت دسترسی فعال است">
          تا رفع تعلیق توسط مدیریت، امکان ورود به فضای کاری برای این حساب وجود ندارد. برای پیگیری علت و بررسی مدارک، با پشتیبانی قنادچی تماس بگیرید.
        </Alert>
        <Link href="/contact" className={buttonClasses("primary", "lg", true)}>
          تماس با پشتیبانی قنادچی
        </Link>
      </div>
      <div className={styles.footerLinks}>
        <Link href="/login">ورود با حساب دیگر</Link>
        <Link href="/">صفحه اصلی</Link>
      </div>
    </section>
  );
}
