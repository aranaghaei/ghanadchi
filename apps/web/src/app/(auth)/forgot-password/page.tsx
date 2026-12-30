import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/AuthShell";
import { ForgotPasswordForm } from "../_components/AuthForms";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "بازیابی گذرواژه" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="بازیابی دسترسی"
      title={<>بازیابی آرام و امن<br />گذرواژه حساب.</>}
      description="در چند قدم ساده، درخواست بازیابی را ثبت کنید تا لینک امن یک‌بارمصرف برای شما ارسال شود."
      imageSrc="/images/brand/ghanadchi-ath.png"
      highlights={[
        "ارسال لینک یک‌بارمصرف در صورت امکان",
        "بدون افشای وضعیت وجود حساب",
        "بازگشت سریع به حساب کاربری",
      ]}
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>گذرواژه</p>
        <h2 className={styles.title}>بازیابی گذرواژه</h2>
        <p className={styles.subtitle}>
          شماره همراه یا ایمیل ثبت‌شده خود را وارد کنید. در صورت امکان، لینک بازیابی برای شما ارسال می‌شود.
        </p>
        <ForgotPasswordForm />
      </section>
    </AuthShell>
  );
}
