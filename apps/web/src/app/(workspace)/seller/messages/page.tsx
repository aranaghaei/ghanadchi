import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · ارتباطات",
  title: "پیام‌ها",
  description: "محل گفت‌وگو با خریداران درباره استعلام موجودی، پله قیمتی و هماهنگی ارسال.",
  action: { label: "مشتریان", href: "/seller/customers" },
  metrics: [
    { label: "رشته پیام نمونه", value: "۲ مورد", detail: "چیدمان پیش‌نمایش" },
    { label: "پاسخ‌نداده", value: "۰ مورد", detail: "سرویس پیام متصل نیست" },
    { label: "پیوست قابل ارسال", value: "غیرفعال", detail: "در انتظار بک‌اند" },
    { label: "ارتباط با پشتیبانی", value: "تیکت", detail: "مسیر جداگانه" },
  ],
  panels: [
    {
      kind: "list",
      title: "نمونه گفت‌وگوهای خریداران",
      items: [
        {
          title: "قنادی نگار · استعلام موجودی شکلات کوپرتور ۷۰٪",
          meta: formatJalaliDateTime("2026-12-21T09:40:00Z"),
          description: "پس از اتصال سرویس پیام، امکان پاسخگویی، ارسال پیش‌فاکتور و پیوست کردن مشخصات فنی فراهم می‌شود.",
          badge: { status: "resolved", label: "پاسخ داده‌شده (نمونه)" },
        },
        {
          title: "کارگاه شیرینی آفتاب · هماهنگی ارسال زنجیره سرد",
          meta: formatJalaliDateTime("2026-12-24T13:15:00Z"),
          description: "نمونه رشته مربوط به ساعات پذیرش و دمای حمل محموله خامه.",
          badge: { status: "in_progress", label: "در انتظار هماهنگی" },
        },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "محدودیت فعلی",
      items: [
        "هیچ پیامی به خریداران ارسال نمی‌شود و محتوای فوق نمونه است.",
        "برای ارتباط عمومی می‌توانید فرم تماس با ما را بررسی کنید.",
      ],
      links: [
        { label: "تماس با ما", href: "/contact" },
        { label: "اعلان‌ها", href: "/seller/notifications" },
      ],
    },
  ],
};

export default function SellerMessagesPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
