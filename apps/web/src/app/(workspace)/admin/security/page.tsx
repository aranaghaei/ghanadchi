import type { Metadata } from "next";
import { AccountSecurityPanel } from "@/components/security/AccountSecurityPanel";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";

export const metadata: Metadata = { title: "امنیت حساب مدیر" };
export const instant = false;

export default function AdminSecurityPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="مدیریت پلتفرم · امنیت"
        title="امنیت حساب و نشست‌های مدیر"
        description="احراز هویت دومرحله‌ای برای حساب‌های مدیریتی اجباری است. تغییرات حساس نیازمند تأیید تازه TOTP هستند."
      />
      <AccountSecurityPanel buttonVariant="admin" showProfileLink={false} />
    </div>
  );
}
