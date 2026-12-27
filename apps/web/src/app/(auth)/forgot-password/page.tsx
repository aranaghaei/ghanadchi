import type { Metadata } from "next";
import { ForgotPasswordForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "بازیابی گذرواژه" };

export default function ForgotPasswordPage() {
  return (
    <section className={styles.card}>
      <h1 className={styles.title}>بازیابی گذرواژه</h1>
      <p className={styles.subtitle}>
        شماره همراه یا ایمیل ثبت‌شده خود را وارد کنید. در صورت وجود حساب و امکان ارسال، لینک یک‌بارمصرف بازیابی برای شما ارسال می‌شود.
      </p>
      <ForgotPasswordForm />
    </section>
  );
}
