import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { LoadingState } from "@/components/ui/Feedback";
import { VerifyOtpForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "تأیید رمز یک‌بارمصرف" };

export default function VerifyOtpPage() {
  return (
    <AuthShell
      eyebrow="تأیید شماره همراه"
      title={<>تأیید سریع،<br />ورود مطمئن.</>}
      description="کد پیامک‌شده را وارد کنید تا ورود یا تأیید شماره همراه شما با امنیت کامل انجام شود."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={[
        "کد ۶ رقمی با اعتبار کوتاه",
        "ارسال مجدد با محدودیت امن",
        "حفظ امنیت حساب کاربری",
      ]}
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>رمز یک‌بارمصرف</p>
        <h2 className={styles.title}>ورود با رمز یک‌بارمصرف</h2>
        <p className={styles.subtitle}>
          شماره همراه خود را وارد کنید و کد ۶ رقمی پیامک‌شده را بنویسید.
        </p>
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم تأیید..." />}>
          <VerifyOtpForm />
        </Suspense>
      </section>
    </AuthShell>
  );
}
