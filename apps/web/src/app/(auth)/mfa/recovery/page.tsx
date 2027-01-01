import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaRecoveryForm } from "../../_components/MfaForms";
import styles from "../../auth.module.css";

export const metadata: Metadata = { title: "بازیابی با کد پشتیبان" };
export const instant = false;

export default function MfaRecoveryPage() {
  return (
    <AuthShell
      eyebrow="بازیابی امن"
      title={<>دسترسی دوباره<br />با کد بازیابی.</>}
      description="اگر به اپلیکیشن احراز هویت دسترسی ندارید، با یکی از کدهای بازیابی وارد حساب شوید."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={["استفاده از کدهای یک‌بارمصرف بازیابی", "حفظ امنیت در شرایط اضطراری", "امکان ادامه دسترسی بدون وقفه"]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>کد بازیابی</p>
        <h2 className={styles.title}>ورود با کد بازیابی</h2>
        <p className={styles.subtitle}>
          یکی از کدهای بازیابی ذخیره‌شده را وارد کنید تا ورود شما تکمیل شود.
        </p>
        <MfaSessionGuard loginPath="/login">
          <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم بازیابی..." />}>
            <MfaRecoveryForm />
          </Suspense>
        </MfaSessionGuard>
      </section>
    </AuthShell>
  );
}
