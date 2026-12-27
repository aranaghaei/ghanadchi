import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { BusinessInfoForm } from "../../_components/ProfileForms";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "پروفایل خریدار · کسب‌وکار",
  title: "اطلاعات کسب‌وکار",
  description: "تعیین نام و نوع فعالیت کسب‌وکار، کد اقتصادی، استان، شهر و کد پستی برای صدور اسناد آینده.",
  action: { label: "بازگشت به پروفایل", href: "/buyer/profile" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "کاربرد اطلاعات صنفی",
      items: [
        "این اطلاعات مبنای صدور پیش‌فاکتور و فاکتور رسمی پس از اتصال سرویس مالی خواهد بود.",
        "کد اقتصادی ۱۱ رقم و کد پستی ۱۰ رقم به‌صورت محلی بررسی می‌شوند.",
        "برای کسب‌وکارهای چندشعبه، از بخش سازمان‌ها استفاده کنید.",
      ],
      links: [
        { label: "سازمان‌ها", href: "/buyer/organizations" },
        { label: "فاکتورها", href: "/buyer/invoices" },
      ],
    },
  ],
};

export default function BuyerBusinessInfoPage() {
  return <WorkspacePage blueprint={blueprint}><BusinessInfoForm /></WorkspacePage>;
}
