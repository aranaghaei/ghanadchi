import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { VerificationQueueTool } from "../../_components/AdminTools";
import { ADMIN_VERIFICATION_QUEUE } from "@/lib/mock/workspace";
import { toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · احراز هویت",
  title: "بررسی احراز هویت",
  description: "بازبینی نمونه درخواست‌های پذیرش تأمین‌کنندگان و شبیه‌سازی محلی تصمیم‌گیری.",
  action: { label: "تأمین‌کنندگان", href: "/admin/users/sellers" },
  metrics: [
    { label: "درخواست در صف", value: toPersianDigits(ADMIN_VERIFICATION_QUEUE.length), detail: "داده نمونه" },
    { label: "تأییدشده امروز", value: "۰ مورد", detail: "سرویس رسمی متصل نیست" },
    { label: "میانگین مدارک", value: "۴ سند", detail: "در صف نمونه" },
    { label: "اعلان به متقاضی", value: "ارسال نشد", detail: "غیرفعال" },
  ],
  panels: [
    {
      kind: "table",
      title: "خلاصه صف نمونه",
      columns: ["شناسه", "کسب‌وکار", "شهر", "تاریخ ارسال", "تعداد مدارک"],
      rows: ADMIN_VERIFICATION_QUEUE.map((item) => [
        item.id,
        item.name,
        item.city,
        item.submittedAt,
        toPersianDigits(item.documents),
      ]),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "معیارهای بازبینی",
      items: [
        "تطابق نام رسمی کسب‌وکار با پروانه کسب و شناسه ملی",
        "بررسی محدوده فعالیت صنفی و شهر اعلام‌شده",
        "دریافت توضیح تکمیلی پیش از رد درخواست پس از اتصال سرویس",
      ],
      links: [
        { label: "گزارش فعالیت‌ها", href: "/admin/audit-logs" },
        { label: "پیشرفت پذیرش تأمین‌کننده", href: "/seller/verification" },
      ],
    },
  ],
};

export default function AdminVerificationPage() {
  return <WorkspacePage blueprint={blueprint}><VerificationQueueTool /></WorkspacePage>;
}
