import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · گزارش‌ها",
  title: "گزارش فروش",
  description: "ساختار گزارش حجم و ارزش فروش نمونه بر اساس دسته کالا و بازه زمانی جلالی.",
  action: { label: "تحلیل درآمد", href: "/seller/reports/revenue" },
  metrics: [
    { label: "فروش هفتگی نمونه", value: "۴۸٬۲۰۰٬۰۰۰ تومان", detail: "+۱۲٪ نمونه" },
    { label: "تعداد سفارش نمونه", value: "۱۴ مورد", detail: "هفته جاری" },
    { label: "میانگین ارزش سفارش", value: "۳٬۴۴۳٬۰۰۰ تومان", detail: "محاسبه نمونه" },
    { label: "خروجی فایل", value: "غیرفعال", detail: "سرویس گزارش‌سازی متصل نیست" },
  ],
  panels: [
    {
      kind: "chart",
      title: "توزیع ارزش فروش نمونه",
      rows: [
        { label: "شکلات و کاکائو", value: 92, display: "۴۴٬۲۰۰٬۰۰۰" },
        { label: "لبنیات و خامه", value: 68, display: "۳۱٬۵۰۰٬۰۰۰" },
        { label: "ابزار و قالب", value: 40, display: "۱۸٬۲۰۰٬۰۰۰" },
        { label: "رنگ و طعم", value: 25, display: "۱۲٬۱۰۰٬۰۰۰" },
      ],
    },
    {
      kind: "table",
      title: "گزارش نمونه بر اساس دسته",
      columns: ["دسته", "تعداد سفارش", "مجموع تعداد", "ارزش نمونه", "سهم از فروش"],
      rows: [
        ["شکلات و کاکائو", "۶", "۱۸۰ کیلوگرم", "۴۴٬۲۰۰٬۰۰۰ تومان", "۳۷٪"],
        ["لبنیات و خامه", "۴", "۲۴۰ کیلوگرم", "۳۱٬۵۰۰٬۰۰۰ تومان", "۲۶٪"],
        ["ابزار و قالب", "۳", "۱۲۰ عدد", "۱۸٬۲۰۰٬۰۰۰ تومان", "۱۵٪"],
        ["رنگ و طعم", "۱", "۱۲ مجموعه", "۱۲٬۱۰۰٬۰۰۰ تومان", "۱۰٪"],
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "فیلترهای پیش‌بینی‌شده",
      items: [
        "انتخاب بازه تاریخ جلالی، دسته، شهر مقصد و وضعیت سفارش.",
        "مقایسه دوره‌ای هفته، ماه و فصل با نمودارهای تحلیلی.",
        "صدور فایل جدولی برای حسابداری کسب‌وکار پس از اتصال سرویس.",
      ],
      links: [
        { label: "سفارش‌ها", href: "/seller/orders" },
        { label: "تحلیل درآمد", href: "/seller/reports/revenue" },
      ],
    },
  ],
};

export default function SellerSalesReportPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
