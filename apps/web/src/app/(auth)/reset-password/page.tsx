import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/Feedback";
import { ResetPasswordForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "تعیین گذرواژه جدید" };

export default function ResetPasswordPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>تعیین گذرواژه جدید</h1>
      <p className={styles.subtitle}>
        گذرواژه جدید باید حداقل ۱۲ نویسه و شامل حروف، رقم و ترکیب پیچیده باشد. پس از تغییر، همه نشست‌های فعال شما پایان می‌یابند.
      </p>
      <Suspense fallback={<LoadingState label="در حال بررسی لینک بازیابی..." />}>
        <ResetPasswordForm />
      </Suspense>
    </section>
  );
}
