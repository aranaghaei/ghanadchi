import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { StoreSettingsForm } from "../_components/SellerTools";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · فروشگاه",
  title: "پروفایل فروشگاه",
  description: "نمایش و بررسی اطلاعات نمایشی فروشگاه و تنظیمات ارتباطی پیش از اتصال سرویس پنل تأمین‌کننده.",
  action: { label: "اطلاعات شرکت", href: "/seller/company" },
  metrics: [
    { label: "نام فروشگاه نمونه", value: "خانه کاکائو تهران", detail: "داده نمایشی" },
    { label: "شهر فعالیت", value: "تهران", detail: "۱ شعبه نمونه" },
    { label: "وضعیت پذیرش", value: "در بررسی", detail: "پیشرفت پذیرش" },
    { label: "امتیاز نمایشی", value: "⭐ ۴٫۸", detail: "از کاتالوگ نمونه" },
  ],
  panels: [
    {
      kind: "detail",
      title: "اطلاعات نمایشی پروفایل",
      rows: [
        { label: "تأمین‌کننده", value: "خانه کاکائو تهران" },
        { label: "تخصص", value: "شکلات، کاکائو و مواد اولیه قنادی" },
        { label: "شماره تماس نمونه", value: "۰۹۱۲۳۴۵۶۷۸۹" },
        { label: "تاریخ عضویت نمونه", value: "۱۴۰۲" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "تکمیل پروفایل رسمی",
      items: [
        "اطلاعات صنفی و مدارک احراز هویت در بخشی جداگانه پیگیری می‌شود.",
        "تغییرات این فرم به‌صورت محلی اعتبارسنجی شده و ذخیره نمی‌گردد.",
      ],
      links: [
        { label: "پیشرفت پذیرش", href: "/seller/verification" },
        { label: "تنظیمات حساب", href: "/seller/settings/account" },
      ],
    },
  ],
};

export default function SellerProfilePage() {
  return <WorkspacePage blueprint={blueprint}><StoreSettingsForm /></WorkspacePage>;
}
