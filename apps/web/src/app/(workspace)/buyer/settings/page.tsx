import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { SettingsForm } from "../_components/ProfileForms";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · ترجیح‌ها",
  title: "تنظیمات",
  description: "تنظیم ترجیح اعلان‌ها و بررسی وضعیت اتصال سرویس‌های فضای خریدار.",
  action: { label: "اعلان‌ها", href: "/buyer/notifications" },
  panels: [
    {
      kind: "detail",
      title: "وضعیت ماژول‌ها",
      rows: [
        { label: "احراز هویت و نشست", value: "متصل نیست" },
        { label: "سفارش، پرداخت و فاکتور", value: "متصل نیست" },
        { label: "سبد، علاقه‌مندی و مقایسه", value: "محلی در مرورگر" },
        { label: "زبان و تقویم", value: "فارسی · جلالی · تومان" },
      ],
    },
  ],
};

export default function BuyerSettingsPage() {
  return <WorkspacePage blueprint={blueprint}><SettingsForm /></WorkspacePage>;
}
