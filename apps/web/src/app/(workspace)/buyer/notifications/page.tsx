import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_NOTIFICATIONS } from "@/lib/mock/workspace";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · آگاهی",
  title: "اعلان‌ها",
  description: "رویدادهای نمونه مرتبط با سفارش، پیش‌فاکتور و موجودی کالا.",
  action: { label: "تنظیمات اعلان", href: "/buyer/settings" },
  metrics: [
    { label: "کل اعلان‌های نمونه", value: "۳ مورد", detail: "داده نمایشی" },
    { label: "خوانده‌نشده", value: "۲ مورد", detail: "آخرین رویدادها" },
    { label: "خوانده‌شده", value: "۱ مورد", detail: "به‌روزرسانی موجودی" },
    { label: "ارسال واقعی", value: "غیرفعال", detail: "سرویس اعلان متصل نیست" },
  ],
  panels: [
    {
      kind: "list",
      title: "فهرست اعلان‌های نمونه",
      items: DEMO_NOTIFICATIONS.map((item) => ({
        title: item.title,
        meta: formatJalaliDateTime(item.at),
        description: item.body,
        badge: item.read
          ? { status: "resolved", label: "خوانده‌شده" }
          : item.tone === "warning"
            ? { status: "pending_payment", label: "نیاز به اقدام (نمونه)" }
            : { status: "shipped", label: "جدید" },
      })),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "درباره اعلان‌ها",
      items: [
        "اعلان‌های این صفحه نمونه هستند و از سرویسی ارسال نشده‌اند.",
        "پس از اتصال، ترجیح دریافت اعلان‌های سفارش، پیشنهادها و اطلاعیه‌های سیستم از بخش تنظیمات قابل انتخاب است.",
      ],
      links: [
        { label: "تاریخچه سفارش‌ها", href: "/buyer/orders" },
        { label: "تنظیمات", href: "/buyer/settings" },
      ],
    },
  ],
};

export default function BuyerNotificationsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
