import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaChallengeForm } from "@/app/(auth)/_components/MfaForms";
import styles from "@/app/(auth)/auth.module.css";

export const metadata: Metadata = { title: "تأیید دومرحله‌ای مدیران" };
export const instant = false;

export default function AdminMfaPage() {
  return (
    <AuthShell
      eyebrow="امنیت مدیریتی"
      title={<>تأیید دومرحله‌ای<br />دسترسی مدیران.</>}
      description="برای ورود به پنل مدیریت، کد امنیتی خود را وارد کنید."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={["محافظت از دسترسی‌های حساس مدیریتی", "تأیید با اپلیکیشن احراز هویت یا کد بازیابی", "گام نهایی ورود امن"]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>تأیید امنیتی</p>
        <h2 className={styles.title}>تأیید دومرحله‌ای مدیران</h2>
        <p className={styles.subtitle}>
          کد ۶ رقمی اپلیکیشن احراز هویت یا کد بازیابی یک‌بارمصرف خود را وارد کنید.
        </p>
        <MfaSessionGuard loginPath="/admin/login">
          <Suspense fallback={<LoadingState label="در حال آماده‌سازی..." />}>
            <MfaChallengeForm defaultNext="/admin" loginPath="/admin/login" />
          </Suspense>
        </MfaSessionGuard>
      </section>
    </AuthShell>
  );
}
