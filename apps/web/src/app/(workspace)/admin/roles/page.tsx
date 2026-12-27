import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";
import { RolesAdminPanel } from "../_components/RolesAdminPanel";

export const metadata: Metadata = { title: "نقش‌ها و مجوزها" };
export const instant = false;

export default function AdminRolesPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="مدیریت پلتفرم · مجوزها"
        title="نقش‌ها و مجوزهای سیستمی"
        description="ماتریس واقعی نقش‌های پلتفرم و تغییر نقش سیستمی کاربران توسط مدیر ارشد با ثبت دلیل در لاگ امنیتی."
      />
      <RolesAdminPanel />
    </div>
  );
}
