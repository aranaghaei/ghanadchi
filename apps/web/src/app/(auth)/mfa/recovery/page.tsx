import type { Metadata } from "next";
import { Suspense } from "react";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaRecoveryForm } from "../../_components/MfaForms";
import styles from "../../auth.module.css";

export const metadata: Metadata = { title: "ورود با کد بازیابی" };
export const instant = false;

export default function MfaRecoveryPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>ورود با کد بازیابی</h1>
      <p className={styles.subtitle}>
        اگر به اپلیکیشن احراز هویت دسترسی ندارید، یکی از کدهای بازیابی یک‌بارمصرفی که هنگام فعال‌سازی ذخیره کردید را وارد کنید.
      </p>
      <MfaSessionGuard loginPath="/login">
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم بازیابی..." />}>
          <MfaRecoveryForm />
        </Suspense>
      </MfaSessionGuard>
    </section>
  );
}
