import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_ORDERS } from "@/lib/mock/workspace";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · حمل‌ونقل",
  title: "حمل‌ونقل",
  description: "نظارت بر شیوه ارسال، زنجیره سرد و زمان تحویل سفارش‌های نمونه.",
  action: { label: "آماده‌سازی تأمین‌کننده", href: "/seller/shipping" },
  metrics: [
    { label: "محموله نمونه", value: "۳ مورد", detail: "داده نمایشی" },
    { label: "تحویل به حمل", value: "۱ مورد", detail: "قنادچی-۱۴۰۴-۱۰۴۲" },
    { label: "تحویل نهایی", value: "۱ مورد", detail: "قنادچی-۱۴۰۴-۱۰۳۹" },
    { label: "ردیابی زنده", value: "غیرفعال", detail: "سرویس حمل متصل نیست" },
  ],
  panels: [
    {
      kind: "table",
      title: "وضعیت حمل نمونه",
      columns: ["شماره سفارش", "شهر مقصد", "آخرین رویداد", "زمان", "وضعیت"],
      rows: DEMO_ORDERS.map((order) => {
        const lastEvent = order.trackingEvents[order.trackingEvents.length - 1];
        return [
          order.code,
          order.shippingCity,
          lastEvent?.title ?? "—",
          formatJalaliDateTime(lastEvent?.at ?? order.createdAt),
          { status: order.status, label: order.status === "shipped" ? "در مسیر" : order.status === "delivered" ? "تحویل شده" : "در انتظار پرداخت" },
        ];
      }),
    },
    {
      kind: "guide",
      title: "تنظیمات حمل‌ونقل پس از اتصال",
      items: [
        "تعریف ناوگان استاندارد و زنجیره سرد بر اساس دسته کالا",
        "محاسبه هزینه ارسال بر اساس وزن، حجم و شهر مقصد",
        "ثبت رسید تحویل و زمان پذیرش در نشانی خریدار",
      ],
      links: [
        { label: "سفارش‌ها", href: "/admin/orders" },
        { label: "نشانی‌های خریدار", href: "/buyer/addresses" },
      ],
    },
  ],
};

export default function AdminShippingPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
