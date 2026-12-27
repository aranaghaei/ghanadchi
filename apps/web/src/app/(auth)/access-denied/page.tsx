import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "عدم دسترسی مجاز" };

export default function AccessDeniedPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>شما مجاز به مشاهده این بخش نیستید</h1>
      <p className={styles.subtitle}>
        سطح دسترسی حساب فعلی شما برای این فضا یا عملیات کافی نیست. این محدودیت در سمت سرور نیز اعمال می‌شود.
      </p>
      <div className={styles.form} style={{ marginBlockStart: 0 }}>
        <Alert tone="warning" title="نیاز به مجوز بیشتر">
          اگر فکر می‌کنید این حساب باید به فضای مدیریت یا بخش خاصی دسترسی داشته باشد، با مدیر ارشد پلتفرم تماس بگیرید. دسترسی با تغییر پارامترهای مرورگر تغییر نمی‌کند.
        </Alert>
        <Link href="/buyer" className={buttonClasses("primary", "lg", true)}>
          رفتن به فضای خریدار
        </Link>
        <Link href="/" className={buttonClasses("secondary", "md", true)}>
          بازگشت به صفحه اصلی
        </Link>
      </div>
      <div className={styles.footerLinks}>
        <Link href="/login">ورود با حساب دیگر</Link>
        <Link href="/admin/login">ورود مدیران</Link>
      </div>
    </section>
  );
}
