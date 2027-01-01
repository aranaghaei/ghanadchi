import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { SellerCompanyForm } from "../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · اسناد صنفی",
  title: "اطلاعات شرکت",
  description: "اطلاعات حقوقی، شناسه ملی و کد اقتصادی سازمان را ثبت و ویرایش کنید.",
  demoNotice: false,
  action: { label: "پیشرفت پذیرش", href: "/seller/verification" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "محرمانگی مدارک",
      items: [
        "اطلاعات حقوقی در پایگاه داده ذخیره می‌شود و مبنای بررسی احراز هویت است.",
        "بارگذاری مدارک تنها در صفحه احراز هویت انجام می‌شود.",
      ],
      links: [
        { label: "احراز هویت", href: "/seller/verification" },
        { label: "ثبت‌نام تأمین‌کننده", href: "/seller/register" },
      ],
    },
  ],
};

export default function SellerCompanyPage() {
  return <WorkspacePage blueprint={blueprint}><SellerCompanyForm /></WorkspacePage>;
}
