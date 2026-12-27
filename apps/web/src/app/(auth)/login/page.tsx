import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/Feedback";
import { LoginForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "ورود به حساب" };

export default function LoginPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>ورود به قنادچی</h1>
      <p className={styles.subtitle}>
        با شماره همراه یا ایمیل و گذرواژه، یا رمز یک‌بارمصرف پیامکی وارد شوید. فضای کاری شما بر اساس نقش و مجوزهای واقعی حساب تعیین می‌شود.
      </p>
      <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم ورود..." />}>
        <LoginForm />
      </Suspense>
    </section>
  );
}
