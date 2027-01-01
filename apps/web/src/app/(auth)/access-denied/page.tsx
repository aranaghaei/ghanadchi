import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "عدم دسترسی مجاز" };

export default function AccessDeniedPage() {
  return (
    <AuthShell
      eyebrow="دسترسی"
      title={<>این بخش برای نقش<br />حساب شما فعال نیست.</>}
      description="ممکن است با حساب دیگری وارد شده باشید یا این بخش به مجوز متفاوتی نیاز داشته باشد."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={["تفکیک دسترسی بر اساس نقش و مجوز", "حفاظت از بخش‌های مدیریتی و مالی", "راهنمای مسیر درست ورود"]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>عدم دسترسی</p>
        <h2 className={styles.title}>شما مجاز به مشاهده این بخش نیستید</h2>
        <p className={styles.subtitle}>
          سطح دسترسی حساب فعلی شما برای این صفحه کافی نیست. از مسیر مناسب وارد شوید یا با مدیر سیستم هماهنگ کنید.
        </p>
        <div className={styles.form} style={{ marginBlockStart: 0 }}>
          <Alert tone="warning" title="نیاز به مسیر مناسب">
            اگر این حساب باید به این بخش دسترسی داشته باشد، با مدیر ارشد پلتفرم تماس بگیرید.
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
    </AuthShell>
  );
}
