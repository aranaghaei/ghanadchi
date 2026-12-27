import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";
import { UsersAdminPanel } from "../_components/UsersAdminPanel";

export const metadata: Metadata = { title: "مدیریت کاربران" };
export const instant = false;

export default function AdminUsersPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="مدیریت پلتفرم · حساب‌ها"
        title="مدیریت کاربران"
        description="مشاهده زنده حساب‌ها، تغییر وضعیت فعال/تعلیق و بازنشانی احراز هویت دومرحله‌ای با ثبت دلیل و تأیید تازه TOTP."
      />
      <UsersAdminPanel />
    </div>
  );
}
