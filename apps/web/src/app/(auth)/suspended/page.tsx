import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "حساب تعلیق شده" };

export default function SuspendedPage() {
  return (
    <AuthShell
      eyebrow="وضعیت حساب"
      title={<>دسترسی این حساب<br />موقتاً متوقف شده است.</>}
      description="در صورت نیاز، تیم پشتیبانی قنادچی برای بررسی وضعیت حساب همراه شماست."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={["بررسی وضعیت توسط تیم پلتفرم", "حفظ امنیت کاربران و تراکنش‌ها", "مسیر روشن برای پیگیری"]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>تعلیق حساب</p>
        <h2 className={styles.title}>دسترسی این حساب موقتاً غیرفعال است</h2>
        <p className={styles.subtitle}>
          حساب کاربری شما توسط مدیریت پلتفرم موقتاً غیرفعال شده است. برای بررسی دلیل و وضعیت، با پشتیبانی تماس بگیرید.
        </p>
        <div className={styles.form} style={{ marginBlockStart: 0 }}>
          <Alert tone="danger" title="دسترسی فعال نیست">
            تا زمان رفع تعلیق، امکان ورود به فضای کاری این حساب وجود ندارد.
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
    </AuthShell>
  );
}
