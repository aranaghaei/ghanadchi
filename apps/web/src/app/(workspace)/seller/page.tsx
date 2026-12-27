import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_SELLER_ORDERS, SELLER_METRICS } from "@/lib/mock/workspace";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · نمای کلی",
  title: "داشبورد تأمین‌کننده",
  description: "نمایی از شاخص‌های نمونه فروش، سفارش‌های دریافتی و وضعیت کالاها پیش از اتصال سرویس فروشگاه.",
  action: { label: "مدیریت محصولات", href: "/seller/products" },
  metrics: SELLER_METRICS.map((metric) => ({ label: metric.label, value: metric.value, detail: metric.trend })),
  panels: [
    {
      kind: "table",
      title: "سفارش‌های نمونه دریافتی",
      columns: ["شماره", "تاریخ", "خریدار", "اقلام", "مبلغ نمونه", "وضعیت"],
      rows: DEMO_SELLER_ORDERS.map((order) => [
        order.code,
        formatJalaliDateTime(order.createdAt),
        order.buyerName,
        toPersianDigits(order.lines.length),
        formatToman(order.total),
        { status: order.status, label: order.status === "shipped" ? "ارسال شده" : order.status === "delivered" ? "تحویل شده" : "در انتظار پرداخت" },
      ]),
    },
    {
      kind: "chart",
      title: "فروش هفتگی نمونه بر اساس دسته",
      subtitle: "نمودار مقایسه‌ای برای نمایش ساختار گزارش‌دهی",
      rows: [
        { label: "شکلات و کاکائو", value: 92, display: "۴۴٬۲۰۰٬۰۰۰" },
        { label: "لبنیات و خامه", value: 68, display: "۳۱٬۵۰۰٬۰۰۰" },
        { label: "ابزار و قالب", value: 40, display: "۱۸٬۲۰۰٬۰۰۰" },
        { label: "رنگ و طعم", value: 25, display: "۱۲٬۱۰۰٬۰۰۰" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "مسیرهای پرکاربرد",
      items: [
        "به‌روزرسانی موجودی و پله‌های قیمتی پیش از پذیرش سفارش",
        "بررسی وضعیت احراز هویت و مدارک صنفی",
        "پیگیری آماده‌سازی و ارسال محموله‌ها",
      ],
      links: [
        { label: "موجودی انبار", href: "/seller/inventory" },
        { label: "قیمت پله‌ای", href: "/seller/wholesale-pricing" },
        { label: "پیشرفت پذیرش", href: "/seller/verification" },
        { label: "آماده‌سازی و ارسال", href: "/seller/shipping" },
      ],
    },
    {
      kind: "detail",
      title: "کالاهای نمونه فروشگاه",
      rows: [
        { label: "تعداد کالا در پیش‌نمایش", value: toPersianDigits(DEMO_PRODUCTS.length) },
        { label: "اتصال کاتالوگ", value: "انجام نشده" },
        { label: "مدیریت واقعی موجودی", value: "غیرفعال" },
      ],
    },
  ],
};

export default function SellerDashboardPage() {
  return (
    <WorkspacePage blueprint={blueprint}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)" }}>
        <Link href="/seller/products" className={buttonClasses("primary", "sm")}>تعریف و بازبینی کالا</Link>
        <Link href="/seller/orders" className={buttonClasses("secondary", "sm")}>سفارش‌های نمونه</Link>
      </div>
    </WorkspacePage>
  );
}
