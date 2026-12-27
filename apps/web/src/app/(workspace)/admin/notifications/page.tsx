import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_NOTIFICATIONS } from "@/lib/mock/workspace";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · اطلاع‌رسانی",
  title: "اعلان‌ها",
  description: "اعلان‌های نمونه سیستم و ساختار ارسال اطلاعیه‌های عمومی به کاربران.",
  action: { label: "تنظیمات پلتفرم", href: "/admin/settings" },
  panels: [
    {
      kind: "list",
      title: "رویدادهای نمونه",
      items: DEMO_NOTIFICATIONS.map((item) => ({
        title: item.title,
        meta: formatJalaliDateTime(item.at),
        description: item.body,
        badge: { status: item.read ? "resolved" : "info", label: item.read ? "خوانده‌شده" : "جدید (نمونه)" },
      })),
    },
    {
      kind: "guide",
      title: "اطلاعیه‌های همگانی",
      items: [
        "ارسال اطلاعیه به خریداران، تأمین‌کنندگان یا گروه‌های شهری پس از اتصال سرویس.",
        "ثبت عنوان، متن و بازه انتشار بر اساس تقویم جلالی و پیش‌نمایش پیش از ارسال.",
        "امکان لغو اطلاعیه پیش از انتشار و ثبت آن در گزارش فعالیت‌ها.",
      ],
      links: [
        { label: "اعلان‌های خریدار", href: "/buyer/notifications" },
        { label: "اعلان‌های تأمین‌کننده", href: "/seller/notifications" },
      ],
    },
  ],
};

export default function AdminNotificationsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
