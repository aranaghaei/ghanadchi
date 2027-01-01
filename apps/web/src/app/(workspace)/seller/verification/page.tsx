import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { VerificationClient } from "../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · پذیرش",
  title: "پیشرفت پذیرش و احراز هویت",
  description: "اطلاعات شرکت، بارگذاری مدارک صنفی و ارسال درخواست بررسی احراز هویت فروشنده.",
  demoNotice: false,
  action: { label: "اطلاعات شرکت", href: "/seller/company" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "نکات مهم",
      items: [
        "پیش از ارسال درخواست، نام حقوقی، شناسه ملی و کد اقتصادی را در صفحه اطلاعات شرکت کامل کنید.",
        "حداقل یک مدرک معتبر بارگذاری کنید تا امکان ارسال درخواست فعال شود.",
        "نتیجه بررسی توسط تیم مدیریت در همین صفحه نمایش داده می‌شود.",
      ],
      links: [
        { label: "اطلاعات شرکت", href: "/seller/company" },
        { label: "پشتیبانی", href: "/seller/support" },
      ],
    },
  ],
};

export default function SellerVerificationPage() {
  return <WorkspacePage blueprint={blueprint}><VerificationClient /></WorkspacePage>;
}
