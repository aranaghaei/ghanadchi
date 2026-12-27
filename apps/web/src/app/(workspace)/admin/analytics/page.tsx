import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · هوش تجاری",
  title: "تحلیل و گزارش‌ها",
  description: "شاخص‌های نمونه گردش مالی، رشد کاربران و توزیع فعالیت در بازار عمده قنادچی.",
  action: { label: "گزارش فعالیت‌ها", href: "/admin/audit-logs" },
  metrics: [
    { label: "گردش مالی نمونه", value: "۴۱۲ میلیون تومان", detail: "دوره نمونه" },
    { label: "کاربران فعال", value: "۲٬۴۸۰", detail: "خریدار و تأمین‌کننده" },
    { label: "نرخ تکرار خرید", value: "۳۴٪", detail: "داده نمایشی" },
    { label: "استخراج گزارش", value: "غیرفعال", detail: "سرویس تحلیل متصل نیست" },
  ],
  panels: [
    {
      kind: "chart",
      title: "حجم سفارش نمونه بر اساس دسته",
      rows: [
        { label: "شکلات و کاکائو", value: 95, display: "۳۸٪" },
        { label: "لبنیات و خامه", value: 72, display: "۲۸٪" },
        { label: "ابزار و قالب", value: 54, display: "۲۰٪" },
        { label: "رنگ و طعم", value: 36, display: "۱۴٪" },
      ],
    },
    {
      kind: "table",
      title: "شاخص‌های دوره‌ای نمونه",
      columns: ["دوره", "سفارش‌ها", "کاربران جدید", "مجموع نمونه", "رشد"],
      rows: [
        ["هفته جاری", "۸۷", "۴۲", "۴۱۲ میلیون تومان", "+۹٪"],
        ["هفته پیش", "۸۰", "۳۶", "۳۷۸ میلیون تومان", "+۶٪"],
        ["ماه جاری", "۳۵۲", "۱۶۸", "۱٫۶ میلیارد تومان", "+۱۱٪"],
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "محدودیت تحلیل‌ها",
      items: [
        "تمامی ارقام این صفحه نمونه هستند و از پایگاه داده واقعی استخراج نشده‌اند.",
        "پس از اتصال سرویس، فیلترهای تاریخ جلالی، شهر و نقش در دسترس قرار می‌گیرند.",
      ],
      links: [
        { label: "گزارش فروش تأمین‌کننده", href: "/seller/reports/sales" },
        { label: "سفارش‌ها", href: "/admin/orders" },
      ],
    },
  ],
};

export default function AdminAnalyticsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
