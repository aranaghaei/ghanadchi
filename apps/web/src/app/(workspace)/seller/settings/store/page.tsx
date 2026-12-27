import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { StoreSettingsForm } from "../../_components/SellerTools";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · تنظیمات",
  title: "تنظیمات فروشگاه",
  description: "بررسی نام، شماره تماس، شهر و توضیح فعالیت فروشگاه پیش از اتصال سرویس تنظیمات.",
  action: { label: "پروفایل فروشگاه", href: "/seller/profile" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "تنظیمات نمایشی",
      items: [
        "تغییرات این فرم به‌صورت محلی اعتبارسنجی می‌شود و ذخیره نمی‌گردد.",
        "تنظیمات مربوط به احراز هویت و دسترسی حساب در بخشی جداگانه قرار دارد.",
      ],
      links: [
        { label: "تنظیمات حساب", href: "/seller/settings/account" },
        { label: "پیشرفت پذیرش", href: "/seller/verification" },
      ],
    },
  ],
};

export default function SellerStoreSettingsPage() {
  return <WorkspacePage blueprint={blueprint}><StoreSettingsForm /></WorkspacePage>;
}
