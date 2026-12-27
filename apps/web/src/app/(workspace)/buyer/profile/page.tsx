import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · حساب",
  title: "پروفایل خریدار",
  description: "مرکز مدیریت اطلاعات شخصی، اطلاعات کسب‌وکار، سازمان‌ها و نشانی‌های تحویل.",
  action: { label: "ویرایش اطلاعات شخصی", href: "/buyer/profile/personal" },
  metrics: [
    { label: "نقش حساب", value: "خریدار", detail: "در انتظار احراز هویت رسمی" },
    { label: "اطلاعات شخصی", value: "نمونه", detail: "ذخیره محلی ندارد" },
    { label: "کسب‌وکار ثبت‌شده", value: "۱ نمونه", detail: "قنادی نگار" },
    { label: "نشانی‌های نمونه", value: "۲ مورد", detail: "۱ پیش‌فرض" },
  ],
  panels: [
    {
      kind: "detail",
      title: "نمای کلی حساب نمونه",
      rows: [
        { label: "نام نمایشی", value: "سارا محمدی" },
        { label: "کسب‌وکار", value: "قنادی نگار" },
        { label: "استان و شهر", value: "تهران، تهران" },
        { label: "نشانی پیش‌فرض", value: "کارگاه اصلی · خیابان ولیعصر" },
        { label: "وضعیت احراز هویت", value: "انجام نشده" },
      ],
    },
    {
      kind: "list",
      title: "بخش‌های پروفایل",
      items: [
        { title: "اطلاعات شخصی", meta: "نام، شماره همراه، کد ملی و ایمیل", href: "/buyer/profile/personal" },
        { title: "اطلاعات کسب‌وکار", meta: "نوع فعالیت، کد اقتصادی و شهر فعالیت", href: "/buyer/profile/business" },
        { title: "سازمان‌ها", meta: "ساختار چند کارگاه یا شعبه", href: "/buyer/organizations" },
        { title: "نشانی‌ها", meta: "نشانی‌های تحویل و انبار", href: "/buyer/addresses" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "درباره داده‌های پروفایل",
      items: [
        "مقادیر نمایشی این صفحه فقط برای نشان دادن چیدمان رابط هستند.",
        "فرم‌های ویرایش، اعتبارسنجی محلی انجام می‌دهند و داده‌ای ذخیره نمی‌کنند.",
      ],
      links: [
        { label: "امنیت حساب", href: "/buyer/security" },
        { label: "تنظیمات", href: "/buyer/settings" },
      ],
    },
  ],
};

export default function BuyerProfilePage() {
  return <WorkspacePage blueprint={blueprint} />;
}
