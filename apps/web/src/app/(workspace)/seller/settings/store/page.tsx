import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { SellerProfileForm } from "../../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · تنظیمات",
  title: "تنظیمات فروشگاه",
  description: "نام، شماره پشتیبانی، مدت آماده‌سازی و توضیح فعالیت فروشگاه را ویرایش کنید.",
  demoNotice: false,
  action: { label: "پروفایل فروشگاه", href: "/seller/profile" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "راهنمای تنظیمات",
      items: [
        "تغییرات این فرم در پایگاه داده ذخیره می‌شود و پس از ورود مجدد باقی می‌ماند.",
        "مدت آماده‌سازی پیش‌فرض کالاهای جدید است و در صفحه محصول نمایش داده می‌شود.",
        "اطلاعات احراز هویت و شرکت در بخش‌های جداگانه مدیریت می‌شود.",
      ],
      links: [
        { label: "احراز هویت", href: "/seller/verification" },
        { label: "اطلاعات شرکت", href: "/seller/company" },
      ],
    },
  ],
};

export default function SellerStoreSettingsPage() {
  return <WorkspacePage blueprint={blueprint}><SellerProfileForm mode="store" /></WorkspacePage>;
}
