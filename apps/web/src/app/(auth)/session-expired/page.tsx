import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "نشست منقضی شده است" };

export default function SessionExpiredPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>نشست شما پایان یافته است</h1>
      <p className={styles.subtitle}>
        به دلایل امنیتی، نشست‌های غیرفعال یا منقضی‌شده و نشست‌های باطل‌شده پس از تغییر گذرواژه یا تغییر نقش دیگر معتبر نیستند.
      </p>
      <div className={styles.form} style={{ marginBlockStart: 0 }}>
        <Alert tone="info" title="نیاز به ورود مجدد">
          لطفاً دوباره وارد حساب کاربری خود شوید. برای حفظ امنیت، هیچ اطلاعاتی از نشست قبلی بدون ورود مجدد بازخوانی نمی‌شود.
        </Alert>
        <Link href="/login" className={buttonClasses("primary", "lg", true)}>
          ورود مجدد به حساب
        </Link>
      </div>
      <div className={styles.footerLinks}>
        <Link href="/forgot-password">فراموشی گذرواژه</Link>
        <Link href="/">صفحه اصلی</Link>
      </div>
    </section>
  );
}
