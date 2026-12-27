import type { Metadata } from "next";
import { AccountSecurityPanel } from "@/components/security/AccountSecurityPanel";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";

export const metadata: Metadata = { title: "تنظیمات حساب و امنیت تأمین‌کننده" };
export const instant = false;

export default function SellerAccountSettingsPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="فضای تأمین‌کننده · امنیت حساب"
        title="تنظیمات حساب و امنیت"
        description="حفظ امنیت حساب کسب‌وکار با گذرواژه قوی، احراز هویت دومرحله‌ای و کنترل نشست‌های فعال."
      />
      <AccountSecurityPanel buttonVariant="seller" showProfileLink={false} />
    </div>
  );
}
