import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_SELLER_ORDERS } from "@/lib/mock/workspace";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · لجستیک",
  title: "آماده‌سازی و ارسال",
  description: "روند بسته‌بندی، تحویل به حمل‌ونقل و ملاحظات زنجیره سرد برای سفارش‌های نمونه.",
  action: { label: "سفارش‌ها", href: "/seller/orders" },
  metrics: [
    { label: "آماده ارسال", value: "۱ مورد", detail: "سفارش نمونه" },
    { label: "تحویل به حمل", value: "۱ مورد", detail: "قنادچی-۱۴۰۴-۱۰۴۲" },
    { label: "تکمیل تحویل", value: "۱ مورد", detail: "قنادچی-۱۴۰۴-۱۰۳۹" },
    { label: "چاپ برچسب حمل", value: "غیرفعال", detail: "سرویس حمل متصل نیست" },
  ],
  panels: [
    {
      kind: "steps",
      title: "مراحل آماده‌سازی محموله",
      items: [
        { title: "بررسی اقلام و شرایط نگهداری", description: "تطابق تعداد، بسته‌بندی و دمای نگهداری کالاهای لبنی و شکلات." },
        { title: "بسته‌بندی و برچسب‌گذاری", description: "درج شماره سفارش، نام خریدار و هشدارهای حساسیت به دما." },
        { title: "هماهنگی حمل‌ونقل", description: "تعیین ناوگان استاندارد یا زنجیره سرد و ثبت تحویل به راننده." },
        { title: "تأیید تحویل نهایی", description: "دریافت تأیید خریدار و ثبت وضعیت تحویل‌شده پس از اتصال سرویس." },
      ],
    },
    {
      kind: "table",
      title: "وضعیت ارسال نمونه",
      columns: ["شماره سفارش", "مقصد", "آخرین رویداد", "زمان نمونه", "وضعیت"],
      rows: DEMO_SELLER_ORDERS.map((order) => [
        order.code,
        order.shippingCity,
        order.trackingEvents[order.trackingEvents.length - 1]?.title ?? "—",
        formatJalaliDateTime(order.trackingEvents[order.trackingEvents.length - 1]?.at ?? order.createdAt),
        { status: order.status, label: order.status === "shipped" ? "ارسال شده" : order.status === "delivered" ? "تحویل شده" : "در انتظار پرداخت" },
      ]),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "کالاهای حساس به دما",
      items: [
        "خامه، کره و شکلات نیازمند حمل با دمای کنترل‌شده هستند.",
        "زمان پذیرش در نشانی خریدار را پیش از ارسال استعلام کنید.",
      ],
      links: [
        { label: "نشانی‌های خریدار", href: "/buyer/addresses" },
        { label: "تسویه و ارسال", href: "/checkout" },
      ],
    },
  ],
};

export default function SellerShippingPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
