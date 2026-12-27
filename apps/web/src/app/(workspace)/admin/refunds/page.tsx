import type { Metadata } from "next";
import { PageTitle } from "@/components/ui/Surface";
import styles from "@/components/workspace/workspace.module.css";
import { RefundsAdminPanel } from "../_components/RefundsAdminPanel";

export const metadata: Metadata = { title: "بازگشت وجه" };
export const instant = false;

export default function AdminRefundsPage() {
  return (
    <div className={styles.stack}>
      <PageTitle
        eyebrow="مدیریت پلتفرم · مالی"
        title="بازگشت وجه و تفکیک وظایف"
        description="مشاهده زنده درخواست‌های بازگشت وجه با مجوز finance:read و ثبت/تأیید/رد با تفکیک وظایف و تأیید اضافی TOTP."
      />
      <RefundsAdminPanel />
    </div>
  );
}
