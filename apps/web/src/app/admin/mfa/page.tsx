import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaChallengeForm } from "@/app/(auth)/_components/MfaForms";
import styles from "@/app/(auth)/auth.module.css";

export const metadata: Metadata = { title: "تأیید دو مرحله‌ای مدیران" };
export const instant = false;

export default function AdminMfaPage() {
  return (
    <AuthShell>
      <section className={styles.card}>
        <h1 className={styles.title}>تأیید دومرحله‌ای مدیران</h1>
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
