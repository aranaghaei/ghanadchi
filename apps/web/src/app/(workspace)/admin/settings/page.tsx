import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { PlatformSettingsForm } from "../_components/AdminTools";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · پیکربندی",
  title: "تنظیمات پلتفرم",
  description: "بررسی پارامترهای نمونه کارمزد، مهلت بازبینی و آستانه هشدار موجودی.",
  action: { label: "کنترل دسترسی", href: "/admin/access-control" },
  panels: [
    {
      kind: "detail",
      title: "ثوابت رابط کاربری",
      rows: [
        { label: "زبان رابط", value: "فارسی، راست‌به‌چپ" },
        { label: "واحد پول", value: "تومان" },
        { label: "تقویم", value: "جلالی" },
        { label: "قالب شماره همراه", value: "۰۹۱۲۳۴۵۶۷۸۹" },
      ],
    },
  ],
};

export default function AdminSettingsPage() {
  return <WorkspacePage blueprint={blueprint}><PlatformSettingsForm /></WorkspacePage>;
}
