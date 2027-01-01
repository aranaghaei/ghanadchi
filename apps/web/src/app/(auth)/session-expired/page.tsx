import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "نشست منقضی شده است" };

export default function SessionExpiredPage() {
  return (
    <AuthShell
      eyebrow="نشست کاربری"
      title={<>برای ادامه، دوباره<br />وارد حساب شوید.</>}
      description="به دلایل امنیتی یا پایان اعتبار، نشست قبلی شما فعال نیست."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={["حفاظت از امنیت حساب", "ادامه کار پس از ورود مجدد", "اطلاعات حساب شما حفظ شده است"]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>پایان نشست</p>
        <h2 className={styles.title}>نشست شما پایان یافته است</h2>
        <p className={styles.subtitle}>
          لطفاً دوباره وارد شوید تا بتوانید با خیال راحت به کار خود ادامه دهید.
        </p>
        <div className={styles.form} style={{ marginBlockStart: 0 }}>
          <Alert tone="info" title="ورود دوباره">
            برای حفظ امنیت، پس از مدتی عدم فعالیت یا خروج، نیاز به ورود مجدد دارید.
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
    </AuthShell>
  );
}
