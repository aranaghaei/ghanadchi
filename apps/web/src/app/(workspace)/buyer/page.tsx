import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_NOTIFICATIONS, DEMO_ORDERS, DEMO_TICKETS } from "@/lib/mock/workspace";
import { formatJalaliDateTime, formatToman, toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · نمای کلی",
  title: "داشبورد خریدار",
  description: "خلاصه‌ای از سفارش‌های نمونه، اعلان‌ها و مسیرهای پرکاربرد فضای خریدار پیش از اتصال سرویس حساب‌ها.",
  action: { label: "جست‌وجوی کالا", href: "/products" },
  metrics: [
    { label: "سفارش‌های نمونه", value: toPersianDigits(DEMO_ORDERS.length), detail: "رکورد نمایشی" },
    { label: "اعلان‌های خوانده‌نشده", value: toPersianDigits(DEMO_NOTIFICATIONS.filter((item) => !item.read).length), detail: "از مجموع اعلان‌ها" },
    { label: "تیکت‌های فعال", value: toPersianDigits(DEMO_TICKETS.filter((item) => item.status === "in_progress").length), detail: "پشتیبانی نمونه" },
    { label: "مجموع نمونه سفارش‌ها", value: formatToman(DEMO_ORDERS.reduce((sum, order) => sum + order.total, 0)), detail: "داده نمایشی" },
  ],
  panels: [
    {
      kind: "table",
      title: "آخرین سفارش‌های نمونه",
      subtitle: "برای مشاهده روند پیگیری هر سفارش وارد تاریخچه شوید.",
      columns: ["شماره سفارش", "تأمین‌کننده", "تاریخ", "وضعیت", "مبلغ"],
      rows: DEMO_ORDERS.map((order) => [
        { href: "/buyer/orders", label: order.code },
        order.supplierName,
        formatJalaliDateTime(order.createdAt),
        { status: order.status, label: order.status === "shipped" ? "ارسال شده" : order.status === "delivered" ? "تحویل شده" : "در انتظار پرداخت" },
        formatToman(order.total),
      ]),
    },
    {
      kind: "list",
      title: "اعلان‌های اخیر",
      subtitle: "آخرین رویدادهای نمونه مرتبط با خریدار",
      items: DEMO_NOTIFICATIONS.map((item) => ({
        title: item.title,
        meta: formatJalaliDateTime(item.at),
        description: item.body,
        href: "/buyer/notifications",
      })),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "دسترسی‌های سریع",
      subtitle: "مسیرهای اصلی فضای خریدار",
      items: [
        "بررسی سبد محلی و تنظیم تعداد کالاها پیش از استعلام نهایی",
        "مدیریت علاقه‌مندی‌ها و مقایسه تا ۴ کالا به‌صورت محلی",
        "بازبینی نشانی‌های تحویل و اطلاعات کسب‌وکار",
      ],
      links: [
        { label: "سبد خرید", href: "/cart" },
        { label: "علاقه‌مندی‌ها", href: "/buyer/favorites" },
        { label: "نشانی‌ها", href: "/buyer/addresses" },
        { label: "تیکت‌های پشتیبانی", href: "/buyer/support" },
      ],
    },
    {
      kind: "detail",
      title: "وضعیت اتصال سرویس",
      rows: [
        { label: "احراز هویت", value: "متصل نیست" },
        { label: "سفارش و پرداخت", value: "متصل نیست" },
        { label: "داده‌های محلی", value: "سبد، علاقه‌مندی و مقایسه" },
      ],
    },
  ],
  demoText: "داده‌های این داشبورد نمونه هستند و هیچ سفارش، پرداخت یا پیام واقعی را نمایش نمی‌دهند.",
};

export default function BuyerDashboardPage() {
  return (
    <WorkspacePage blueprint={blueprint}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)" }}>
        <Link href="/products" className={buttonClasses("primary", "sm")}>مشاهده کاتالوگ عمده</Link>
        <Link href="/buyer/orders" className={buttonClasses("secondary", "sm")}>تاریخچه سفارش‌ها</Link>
      </div>
    </WorkspacePage>
  );
}
