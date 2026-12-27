import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/layout/AuthShell";
import { LoadingState } from "@/components/ui/Feedback";
import { LoginForm } from "@/app/(auth)/_components/AuthForms";
import styles from "@/app/(auth)/auth.module.css";

export const metadata: Metadata = { title: "ورود مدیران پلتفرم" };
export const instant = false;

export default function AdminLoginPage() {
  return (
    <AuthShell>
      <section className={styles.card}>
        <h1 className={styles.title}>ورود به مدیریت پلتفرم</h1>
        <p className={styles.subtitle}>
          دسترسی اختصاصی کارکنان و مدیران با گذرواژه و احراز هویت دومرحله‌ای اجباری.
        </p>
        <Suspense fallback={<LoadingState label="در حال آماده‌سازی صفحه ورود مدیران..." />}>
          <LoginForm adminOnly />
        </Suspense>
      </section>
    </AuthShell>
  );
}
