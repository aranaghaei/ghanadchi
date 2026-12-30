import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { LoadingState } from "@/components/ui/Feedback";
import { LoginForm } from "@/app/(auth)/_components/AuthForms";
import styles from "@/app/(auth)/auth.module.css";

export const metadata: Metadata = { title: "ورود مدیران پلتفرم" };
export const instant = false;

export default function AdminLoginPage() {
  return (
    <AuthShell
      eyebrow="دسترسی مدیریتی"
      title={<>ورود امن به<br />مدیریت قنادچی.</>}
      description="این بخش مخصوص کارکنان و مدیران پلتفرم است و با احراز هویت دومرحله‌ای محافظت می‌شود."
      imageSrc="/images/brand/ghanadchi-ath.png"
      highlights={[
        "دسترسی محدود به نقش‌های مدیریتی",
        "ورود با گذرواژه و تأیید دومرحله‌ای",
        "نظارت امن بر عملیات پلتفرم",
      ]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>پنل مدیریت</p>
        <h2 className={styles.title}>ورود مدیران پلتفرم</h2>
        <p className={styles.subtitle}>
          برای ادامه، اطلاعات ورود مدیریتی خود را وارد کنید.
        </p>
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی صفحه ورود مدیران..." />}>
          <LoginForm adminOnly />
        </Suspense>
      </section>
    </AuthShell>
  );
}
