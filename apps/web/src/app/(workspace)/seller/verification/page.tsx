import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · پذیرش",
  title: "پیشرفت پذیرش و احراز هویت",
  description: "مراحل بازبینی اطلاعات صنفی و وضعیت نمونه درخواست همکاری تأمین‌کننده.",
  action: { label: "اطلاعات شرکت", href: "/seller/company" },
  metrics: [
    { label: "مرحله فعلی (نمونه)", value: "بازبینی مدارک", detail: "۳ از ۴ گام" },
    { label: "مدارک ارسال‌شده", value: "۰ مورد", detail: "سرویس بارگذاری متصل نیست" },
    { label: "زمان پاسخگویی", value: "اعلام نشده", detail: "پس از راه‌اندازی سرویس" },
    { label: "وضعیت نهایی", value: "تأیید نشده", detail: "دسترسی کامل پس از تأیید" },
  ],
  panels: [
    {
      kind: "steps",
      title: "مراحل پذیرش تأمین‌کننده",
      items: [
        { title: "ثبت اطلاعات کسب‌وکار", description: "تکمیل نام رسمی، نشانی، شهر و شماره تماس کسب‌وکار." },
        { title: "ارسال مدارک صنفی", description: "بارگذاری پروانه کسب، شناسه ملی و کد اقتصادی پس از اتصال سرویس." },
        { title: "بازبینی تیم احراز هویت", description: "بررسی صحت اطلاعات و تطابق مدارک با کسب‌وکار اعلام‌شده." },
        { title: "فعال‌سازی فضای فروشگاه", description: "آغاز تعریف کالا، پله قیمتی و پذیرش سفارش‌ها پس از تأیید رسمی." },
      ],
    },
    {
      kind: "table",
      title: "تاریخچه وضعیت نمونه",
      columns: ["مرحله", "تاریخ نمونه", "توضیح", "وضعیت"],
      rows: [
        ["ایجاد درخواست", "۱۴۰۴/۰۹/۲۵", "اطلاعات کسب‌وکار در پیش‌نمایش ثبت نشد", { status: "approved", label: "نمونه" }],
        ["بارگذاری مدارک", "—", "سرویس بارگذاری مدارک متصل نیست", { status: "pending", label: "در انتظار" }],
        ["بازبینی مدیریت", "—", "در انتظار اتصال سرویس پذیرش", { status: "pending", label: "در انتظار" }],
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "نکات مهم",
      items: [
        "تکمیل فرم در صفحه ثبت‌نام تأمین‌کننده به معنای ارسال درخواست رسمی نیست.",
        "هیچ وضعیت تأییدشده‌ای در پیش‌نمایش صادر نمی‌شود.",
      ],
      links: [
        { label: "ثبت‌نام تأمین‌کننده", href: "/seller/register" },
        { label: "پشتیبانی", href: "/seller/support" },
      ],
    },
  ],
};

export default function SellerVerificationPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
