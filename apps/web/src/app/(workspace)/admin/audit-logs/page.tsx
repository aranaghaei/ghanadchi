import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";
import { AuditLogsPanel } from "../_components/AuditLogsPanel";

export const metadata: Metadata = { title: "گزارش فعالیت‌های امنیتی" };
export const instant = false;

export default function AdminAuditLogsPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="مدیریت پلتفرم · ردپای تغییرات"
        title="گزارش فعالیت‌های امنیتی"
        description="مشاهده لاگ‌های تغییرناپذیر ورود، MFA، نشست‌ها و عملیات حساس مدیریتی با قابلیت فیلتر و صفحه‌بندی."
      />
      <AuditLogsPanel />
    </div>
  );
}
