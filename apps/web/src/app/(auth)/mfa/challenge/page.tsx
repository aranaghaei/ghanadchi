import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { MfaSessionGuard } from "@/components/auth/ProtectedWorkspace";
import { LoadingState } from "@/components/ui/Feedback";
import { MfaChallengeForm } from "../../_components/MfaForms";
import styles from "../../auth.module.css";

export const metadata: Metadata = { title: "تأیید دومرحله‌ای" };
export const instant = false;

export default function MfaChallengePage() {
  return (
    <AuthShell
      eyebrow="امنیت حساب"
      title={<>تأیید دومرحله‌ای<br />برای ورود امن.</>}
      description="برای تکمیل ورود، کد فعال اپلیکیشن احراز هویت خود را وارد کنید."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={["محافظت اضافه از حساب مدیریتی و حرفه‌ای", "سازگار با اپلیکیشن‌های احراز هویت", "گذر امن به فضای کاری"]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>تأیید امنیتی</p>
        <h2 className={styles.title}>تأیید دومرحله‌ای</h2>
        <p className={styles.subtitle}>
          کد ۶ رقمی اپلیکیشن احراز هویت خود را وارد کنید تا ورود شما تکمیل شود.
        </p>
        <MfaSessionGuard loginPath="/login">
          <Suspense fallback={<LoadingState label="در حال آماده‌سازی صفحه تأیید..." />}>
            <MfaChallengeForm />
          </Suspense>
        </MfaSessionGuard>
      </section>
    </AuthShell>
  );
}
