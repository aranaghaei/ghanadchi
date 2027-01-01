import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { LoadingState } from "@/components/ui/Feedback";
import { RegisterForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "ثبت‌نام" };

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="ایجاد حساب"
      title={<>شروع خرید و همکاری<br />در قنادچی.</>}
      description="حساب خود را بسازید تا به قیمت‌گذاری شفاف، سفارش عمده و شبکه تأمین‌کنندگان حرفه‌ای دسترسی داشته باشید."
      imageSrc="/images/brand/ghanadchi-ath.webp"
      highlights={[
        "ثبت‌نام سریع با شماره همراه ایرانی",
        "مناسب برای خریدار شخصی و حساب‌های سازمانی",
        "پایه‌ای امن برای سفارش و همکاری بلندمدت",
      ]}
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>ثبت‌نام</p>
        <h2 className={styles.title}>ایجاد حساب در قنادچی</h2>
        <p className={styles.subtitle}>
          با تأیید شماره همراه و انتخاب گذرواژه امن، حساب کاربری خود را بسازید.
        </p>
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی فرم ثبت‌نام..." />}>
          <RegisterForm />
        </Suspense>
      </section>
    </AuthShell>
  );
}
