import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { LoadingState } from "@/components/ui/Feedback";
import { LoginForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "ورود به حساب" };

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="ورود به حساب"
      title={<>به فضای کاری<br />قنادچی خوش آمدید.</>}
      description="برای ادامه خرید عمده، مدیریت سفارش‌ها یا پیگیری همکاری، وارد حساب خود شوید."
      imageSrc="/images/brand/ghanadchi-ath.png"
      highlights={[
        "ورود با شماره همراه، ایمیل یا رمز یک‌بارمصرف",
        "دسترسی متناسب با نقش خریدار، تأمین‌کننده یا مدیر",
        "ادامه فرایند خرید و سفارش بدون وقفه",
      ]}
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>حساب کاربری</p>
        <h2 className={styles.title}>ورود به قنادچی</h2>
        <p className={styles.subtitle}>
          شماره همراه یا ایمیل و گذرواژه خود را وارد کنید، یا با رمز یک‌بارمصرف پیامکی وارد شوید.
        </p>
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم ورود..." />}>
          <LoginForm />
        </Suspense>
      </section>
    </AuthShell>
  );
}
