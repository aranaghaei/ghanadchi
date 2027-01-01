import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaEnrollForm } from "../../_components/MfaForms";
import styles from "../../auth.module.css";

export const metadata: Metadata = { title: "فعال‌سازی احراز هویت دومرحله‌ای" };
export const instant = false;

export default function MfaEnrollPage() {
  return (
    <AuthShell
      eyebrow="امنیت بیشتر"
      title={<>فعال‌سازی احراز<br />هویت دومرحله‌ای.</>}
      description="با اتصال اپلیکیشن احراز هویت، لایه‌ای مطمئن‌تر برای ورود و مدیریت حساب خود ایجاد کنید."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={["راه‌اندازی سریع با کد QR یا کلید دستی", "کدهای بازیابی برای شرایط اضطراری", "امنیت بالاتر برای حساب‌های کاری"]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>راه‌اندازی امنیت</p>
        <h2 className={styles.title}>احراز هویت دومرحله‌ای (TOTP)</h2>
        <p className={styles.subtitle}>
          اپلیکیشن احراز هویت را متصل کنید تا ورود شما در کنار گذرواژه، با یک کد زمان‌دار امن‌تر شود.
        </p>
        <MfaSessionGuard loginPath="/login">
          <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم فعال‌سازی..." />}>
            <MfaEnrollForm />
          </Suspense>
        </MfaSessionGuard>
      </section>
    </AuthShell>
  );
}
