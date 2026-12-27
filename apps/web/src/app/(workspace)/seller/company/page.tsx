import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · اسناد صنفی",
  title: "اطلاعات شرکت",
  description: "ساختار ثبت اطلاعات حقوقی، شناسه ملی، کد اقتصادی و اسناد صنفی برای بازبینی احراز هویت.",
  action: { label: "پیشرفت پذیرش", href: "/seller/verification" },
  metrics: [
    { label: "نوع شخصیت", value: "حقوقی (نمونه)", detail: "کارگاه و پخش" },
    { label: "مدارک بارگذاری‌شده", value: "۰ مورد", detail: "سرویس بارگذاری متصل نیست" },
    { label: "وضعیت بازبینی", value: "در انتظار", detail: "تیم احراز هویت" },
    { label: "اعتبارسنجی کد اقتصادی", value: "۱۱ رقم", detail: "قالب ایرانی" },
  ],
  panels: [
    {
      kind: "detail",
      title: "فیلدهای اطلاعات شرکت",
      subtitle: "پس از اتصال سرویس، این اطلاعات برای تأیید رسمی کسب‌وکار استفاده می‌شوند.",
      rows: [
        { label: "نام رسمی شرکت", value: "خانه کاکائو تهران (نمونه)" },
        { label: "شناسه ملی / کد ملی", value: "در انتظار تکمیل" },
        { label: "کد اقتصادی", value: "در انتظار تکمیل · ۱۱ رقم" },
        { label: "شماره پروانه کسب", value: "در انتظار تکمیل" },
        { label: "استان و شهر ثبت", value: "تهران، تهران" },
        { label: "نشانی کسب‌وکار", value: "در انتظار تکمیل" },
      ],
    },
    {
      kind: "steps",
      title: "مدارک موردنیاز بازبینی",
      items: [
        { title: "پروانه کسب یا مجوز فعالیت", description: "سند معتبر صنفی متناسب با نوع فعالیت تأمین‌کننده." },
        { title: "اطلاعات هویتی مسئول", description: "کد ملی، شماره همراه و نشانی ارتباطی مسئول کسب‌وکار." },
        { title: "اسناد مالی و بانکی", description: "اطلاعات حساب برای تسویه پس از اتصال سرویس پرداخت." },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "محرمانگی مدارک",
      items: [
        "در نسخه فعلی هیچ سند یا اطلاعات شناسایی بارگذاری نکنید.",
        "فرم ثبت‌نام تأمین‌کننده تنها اعتبارسنجی محلی انجام می‌دهد.",
      ],
      links: [
        { label: "ثبت‌نام تأمین‌کننده", href: "/seller/register" },
        { label: "بررسی احراز هویت (مدیریت)", href: "/admin/sellers/verification" },
      ],
    },
  ],
};

export default function SellerCompanyPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
