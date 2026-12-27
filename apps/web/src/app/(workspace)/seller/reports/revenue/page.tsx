import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · مالی و تحلیل",
  title: "تحلیل درآمد",
  description: "نمایش ترکیب درآمد نمونه، حاشیه تخمینی و نکات برنامه‌ریزی ظرفیت تأمین.",
  action: { label: "گزارش فروش", href: "/seller/reports/sales" },
  metrics: [
    { label: "درآمد تخمینی ماه", value: "۱۸۶٬۰۰۰٬۰۰۰ تومان", detail: "+۸٪ نمونه" },
    { label: "درآمد تسویه‌شده", value: "۰ تومان", detail: "سرویس تسویه متصل نیست" },
    { label: "متوسط تخفیف پله‌ای", value: "۱۲٪", detail: "از کاتالوگ نمونه" },
    { label: "پیش‌بینی واقعی", value: "در دسترس نیست", detail: "نیاز به داده معاملاتی" },
  ],
  panels: [
    {
      kind: "chart",
      title: "سهم منابع درآمدی نمونه",
      rows: [
        { label: "فروش عمده", value: 88, display: "۱۶۳ میلیون" },
        { label: "سفارش ویژه کارگاه", value: 42, display: "۱۸ میلیون" },
        { label: "بسته‌بندی اختصاصی", value: 18, display: "۵ میلیون" },
      ],
    },
    {
      kind: "detail",
      title: "مؤلفه‌های محاسبه درآمد پس از اتصال",
      rows: [
        { label: "مبلغ کالاها", value: "بر اساس پله قیمتی منطبق" },
        { label: "هزینه بسته‌بندی", value: "تعریف‌شده به ازای هر واحد" },
        { label: "هزینه حمل", value: "طبق توافق حمل‌ونقل" },
        { label: "کسر بازگشت و اختلاف", value: "پس از تأیید تیکت مالی" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "تفسیر داده‌های نمونه",
      items: [
        "ارقام این صفحه برای نمایش چیدمان گزارش است و مبنای تصمیم‌گیری مالی نیست.",
        "پس از اتصال سرویس، درآمد تنها بر اساس سفارش‌های تأییدشده و تسویه‌شده محاسبه می‌شود.",
      ],
      links: [
        { label: "پرداخت‌ها", href: "/seller/payments" },
        { label: "قیمت پله‌ای عمده", href: "/seller/wholesale-pricing" },
      ],
    },
  ],
};

export default function SellerRevenueReportPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
