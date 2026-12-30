import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { LoadingState } from "@/components/ui/Feedback";
import { ResetPasswordForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "تعیین گذرواژه جدید" };

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="گذرواژه جدید"
      title={<>یک گذرواژه تازه،<br />یک شروع مطمئن.</>}
      description="گذرواژه جدید خود را با دقت انتخاب کنید تا امنیت حساب و دسترسی شما حفظ شود."
      imageSrc="/images/brand/ghanadchi-ath.png"
      highlights={[
        "حداقل ۱۲ نویسه با ترکیب امن",
        "پایان همه نشست‌های فعال پس از تغییر",
        "محافظت از حساب و سفارش‌های شما",
      ]}
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>امنیت حساب</p>
        <h2 className={styles.title}>تعیین گذرواژه جدید</h2>
        <p className={styles.subtitle}>
          گذرواژه جدید باید حداقل ۱۲ نویسه و شامل حروف، رقم و ترکیب پیچیده باشد.
        </p>
        <Suspense fallback={<LoadingState label="در حال بررسی لینک بازیابی..." />}>
          <ResetPasswordForm />
        </Suspense>
      </section>
    </AuthShell>
  );
}
