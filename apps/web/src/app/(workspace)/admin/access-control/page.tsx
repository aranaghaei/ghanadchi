import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";
import { AccessControlPanel } from "../_components/AccessControlPanel";

export const metadata: Metadata = { title: "کنترل دسترسی" };
export const instant = false;

export default function AdminAccessControlPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="مدیریت پلتفرم · امنیت"
        title="کنترل دسترسی"
        description="نمای زنده مجوزهای مؤثر حساب شما در سرور و مرزبندی بین نقش سیستمی، عضویت سازمانی و احراز هویت دومرحله‌ای."
      />
      <AccessControlPanel />
    </div>
  );
}
