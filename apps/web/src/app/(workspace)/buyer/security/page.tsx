import type { Metadata } from "next";
import { AccountSecurityPanel } from "@/components/security/AccountSecurityPanel";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";

export const metadata: Metadata = { title: "امنیت حساب خریدار" };
export const instant = false;

export default function BuyerSecurityPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="فضای خریدار · امنیت"
        title="امنیت حساب و نشست‌ها"
        description="مدیریت گذرواژه، احراز هویت دومرحله‌ای اختیاری و نشست‌های فعال دستگاه‌های شما."
      />
      <AccountSecurityPanel buttonVariant="primary" />
    </div>
  );
}
