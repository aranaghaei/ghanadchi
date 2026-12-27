import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/Feedback";
import { RegisterForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "ثبت‌نام" };

export default function RegisterPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>ایجاد حساب در قنادچی</h1>
      <p className={styles.subtitle}>
        با تأیید شماره همراه و انتخاب گذرواژه امن (حداقل ۱۲ نویسه شامل حروف، عدد و ترکیب پیچیده) حساب کاربری خود را بسازید.
      </p>
      <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم ثبت‌نام..." />}>
        <RegisterForm />
      </Suspense>
    </section>
  );
}
