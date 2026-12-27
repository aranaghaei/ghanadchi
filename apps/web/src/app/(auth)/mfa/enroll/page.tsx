import type { Metadata } from "next";
import { Suspense } from "react";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaEnrollForm } from "../../_components/MfaForms";
import styles from "../../auth.module.css";

export const metadata: Metadata = { title: "فعال‌سازی احراز هویت دو مرحله‌ای" };
export const instant = false;

export default function MfaEnrollPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>احراز هویت دو مرحله‌ای (TOTP)</h1>
      <p className={styles.subtitle}>
        با اتصال اپلیکیشن احراز هویت، امنیت حساب شما در برابر سرقت گذرواژه یا شماره SIM به‌طور چشمگیری افزایش می‌یابد.
      </p>
      <MfaSessionGuard loginPath="/login">
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم فعال‌سازی..." />}>
          <MfaEnrollForm />
        </Suspense>
      </MfaSessionGuard>
    </section>
  );
}
