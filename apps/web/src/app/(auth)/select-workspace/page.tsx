import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { LoadingState } from "@/components/ui/Feedback";
import { SelectWorkspaceClient } from "../_components/SelectWorkspaceClient";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "انتخاب فضای کاری" };

export default function SelectWorkspacePage() {
  return (
    <AuthShell
      eyebrow="انتخاب فضا"
      title={<>کدام فضای کاری<br />را می‌خواهید باز کنید؟</>}
      description="حساب شما به بیش از یک فضای کاری دسترسی دارد. مقصد را انتخاب کنید؛ دسترسی هر گزینه بر اساس نقش و مجوزهای تأییدشده سرور تعیین شده است."
      imageSrc="/images/brand/ghanadchi-hero.png"
      highlights={[
        "انتخاب مسیر بر اساس دسترسی واقعی حساب",
        "امکان جابه‌جایی بین فضاهای مجاز",
        "بدون تکیه به نقش انتخابی سمت کاربر",
      ]}
      compact
    >
      <section className={styles.card}>
        <p className={styles.cardEyebrow}>فضای کاری</p>
        <h2 className={styles.title}>انتخاب فضای کاری</h2>
        <p className={styles.subtitle}>یکی از فضاهای مجاز حساب خود را برای ادامه انتخاب کنید.</p>
        <Suspense fallback={<LoadingState label="در حال بررسی دسترسی‌ها..." />}>
          <SelectWorkspaceClient />
        </Suspense>
      </section>
    </AuthShell>
  );
}
