import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/Feedback";
import { VerifyOtpForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "تأیید رمز یک‌بارمصرف" };

export default function VerifyOtpPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>ورود با رمز یک‌بارمصرف</h1>
      <p className={styles.subtitle}>
        شماره همراه خود را وارد کنید و کد ۶ رقمی پیامک‌شده را بنویسید. کدها حداکثر ۵ دقیقه اعتبار دارند و هر کد فقط یک‌بار مصرف است.
      </p>
      <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم تأیید..." />}>
        <VerifyOtpForm />
      </Suspense>
    </section>
  );
}
