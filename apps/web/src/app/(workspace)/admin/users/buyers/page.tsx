import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { formatJalaliDate } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · خریداران",
  title: "خریداران",
  description: "فهرست نمونه کسب‌وکارهای خریدار، شهر فعالیت و وضعیت حساب پیش از اتصال سرویس کاربران.",
  action: { label: "همه کاربران", href: "/admin/users" },
  panels: [
    {
      kind: "table",
      title: "فهرست خریداران نمونه",
      columns: ["کسب‌وکار", "شهر", "تاریخ عضویت", "سفارش نمونه", "وضعیت"],
      rows: [
        ["قنادی نگار", "تهران", formatJalaliDate("2026-11-12T00:00:00Z"), "۳", { status: "approved", label: "فعال" }],
        ["نانوایی سنتی کوثر", "کرج", formatJalaliDate("2026-10-18T00:00:00Z"), "۱", { status: "approved", label: "فعال" }],
        ["شیرینی‌پزی آرزو", "اصفهان", formatJalaliDate("2026-12-02T00:00:00Z"), "۰", { status: "pending", label: "تأیید نشده" }],
      ],
    },
    {
      kind: "guide",
      title: "اقدامات پیش‌بینی‌شده",
      items: [
        "مشاهده جزئیات اطلاعات کسب‌وکار و نشانی‌های تأییدشده",
        "تعلیق یا رفع تعلیق حساب با ثبت دلیل در گزارش فعالیت‌ها",
        "بررسی سوابق سفارش و اختلافات مالی با فیلتر جلالی",
      ],
      links: [
        { label: "سفارش‌ها", href: "/admin/orders" },
        { label: "اختلافات", href: "/admin/disputes" },
      ],
    },
  ],
};

export default function AdminBuyersPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
