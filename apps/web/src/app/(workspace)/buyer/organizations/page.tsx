import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · ساختار",
  title: "سازمان‌ها",
  description: "مدیریت کارگاه‌ها، شعب و واحدهای خرید زیرمجموعه یک کسب‌وکار در نسخه کامل محصول.",
  action: { label: "نشانی‌ها", href: "/buyer/addresses" },
  metrics: [
    { label: "سازمان نمونه", value: "۱ مورد", detail: "قنادی نگار" },
    { label: "واحدهای زیرمجموعه", value: "۲ مورد", detail: "کارگاه و انبار" },
    { label: "کاربران دعوت‌شده", value: "۰ مورد", detail: "سرویس عضویت متصل نیست" },
    { label: "تأیید سازمان", value: "انجام نشده", detail: "پس از احراز هویت رسمی" },
  ],
  panels: [
    {
      kind: "table",
      title: "واحدهای نمونه سازمان",
      columns: ["نام واحد", "نوع", "شهر", "نقش تحویل", "وضعیت"],
      rows: [
        ["کارگاه اصلی", "تولید و پخت", "تهران", "نشانی پیش‌فرض", { status: "approved", label: "نمونه تأییدشده" }],
        ["انبار شمال", "انبار و پخش", "کرج", "تحویل دوم", { status: "pending", label: "در انتظار تأیید" }],
      ],
    },
    {
      kind: "steps",
      title: "قابلیت‌های پیش‌بینی‌شده برای سازمان‌ها",
      items: [
        { title: "دعوت اعضا با نقش‌های محدود", description: "تعیین دسترسی خرید، مشاهده سفارش یا تأیید پرداخت برای هر عضو." },
        { title: "سفارش متمرکز چندواحدی", description: "تجمیع سفارش کارگاه‌ها و توزیع مبلغ بر اساس واحد مصرف‌کننده." },
        { title: "گزارش‌گیری بر اساس واحد", description: "مقایسه مصرف مواد اولیه میان شعب و کارگاه‌ها." },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "وضعیت فعلی",
      items: [
        "ساختار سازمانی فعلاً تنها به‌صورت نمونه نمایش داده می‌شود.",
        "هیچ دعوت‌نامه، عضویت یا تغییر نقشی ثبت نمی‌گردد.",
      ],
      links: [
        { label: "اطلاعات کسب‌وکار", href: "/buyer/profile/business" },
        { label: "نشانی‌ها", href: "/buyer/addresses" },
      ],
    },
  ],
};

export default function BuyerOrganizationsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
