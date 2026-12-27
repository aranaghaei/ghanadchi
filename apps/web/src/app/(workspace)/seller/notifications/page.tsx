import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · آگاهی",
  title: "اعلان‌ها",
  description: "رویدادهای نمونه مربوط به سفارش‌های جدید، تغییر موجودی و وضعیت احراز هویت.",
  action: { label: "تنظیمات حساب", href: "/seller/settings/account" },
  panels: [
    {
      kind: "list",
      title: "اعلان‌های نمونه",
      items: [
        {
          title: "سفارش جدید در انتظار بررسی",
          meta: formatJalaliDateTime("2026-12-26T12:00:00Z"),
          description: "سفارش قنادچی-۱۴۰۴-۱۰۴۵ در انتظار تکمیل پرداخت خریدار است.",
          badge: { status: "pending_payment", label: "نیاز به بررسی" },
        },
        {
          title: "موجودی یک کالا به آستانه هشدار رسید",
          meta: formatJalaliDateTime("2026-12-24T08:20:00Z"),
          description: "لازم است موجودی کالاهای حساس به دما پیش از پذیرش سفارش بعدی بروزرسانی شود.",
          badge: { status: "low_stock", label: "هشدار موجودی" },
        },
        {
          title: "یادآور تکمیل مدارک پذیرش",
          meta: formatJalaliDateTime("2026-12-20T10:00:00Z"),
          description: "تکمیل اطلاعات صنفی پس از اتصال سرویس احراز هویت امکان‌پذیر است.",
          badge: { status: "info", label: "اطلاعیه" },
        },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "دریافت اعلان",
      items: [
        "اعلان‌های فعلی نمونه بوده و از سرویس ارسال نشده‌اند.",
        "پس از اتصال، امکان تنظیم دریافت اعلان سفارش، موجودی و تسویه وجود دارد.",
      ],
      links: [
        { label: "سفارش‌ها", href: "/seller/orders" },
        { label: "موجودی انبار", href: "/seller/inventory" },
      ],
    },
  ],
};

export default function SellerNotificationsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
