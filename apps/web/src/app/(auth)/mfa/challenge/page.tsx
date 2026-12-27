import type { Metadata } from "next";
import { Suspense } from "react";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaChallengeForm } from "../../_components/MfaForms";
import styles from "../../auth.module.css";

export const metadata: Metadata = { title: "تأیید دو مرحله‌ای" };
export const instant = false;

export default function MfaChallengePage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>تأیید دو مرحله‌ای</h1>
      <p className={styles.subtitle}>
        گذرواژه شما تأیید شد. برای تکمیل ورود، کد ۶ رقمی فعلی اپلیکیشن احراز هویت خود را وارد کنید.
      </p>
      <MfaSessionGuard loginPath="/login">
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی صفحه تأیید..." />}>
          <MfaChallengeForm />
        </Suspense>
      </MfaSessionGuard>
    </section>
  );
}
