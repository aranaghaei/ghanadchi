import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_TICKETS } from "@/lib/mock/workspace";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · پشتیبانی",
  title: "تیکت‌های پشتیبانی",
  description: "صف نمونه تیکت‌های خریداران و تأمین‌کنندگان پیش از اتصال سرویس پشتیبانی.",
  action: { label: "اختلافات", href: "/admin/disputes" },
  metrics: [
    { label: "تیکت نمونه", value: "۲ مورد", detail: "داده نمایشی" },
    { label: "در حال بررسی", value: "۱ مورد", detail: "حمل‌ونقل" },
    { label: "حل‌شده", value: "۱ مورد", detail: "مالی" },
    { label: "پاسخ‌گویی واقعی", value: "غیرفعال", detail: "سرویس تیکت متصل نیست" },
  ],
  panels: [
    {
      kind: "table",
      title: "فهرست تیکت‌های نمونه",
      columns: ["شناسه", "موضوع", "دسته", "بروزرسانی", "وضعیت"],
      rows: DEMO_TICKETS.map((ticket) => [
        ticket.id,
        ticket.subject,
        ticket.category,
        formatJalaliDateTime(ticket.updatedAt),
        { status: ticket.status, label: ticket.status === "resolved" ? "حل‌شده" : "در حال بررسی" },
      ]),
    },
    {
      kind: "guide",
      title: "دسته‌بندی پشتیبانی",
      items: [
        "تیکت‌های مالی و تسویه باید به مستندات پرداخت متصل شوند.",
        "تیکت‌های حمل‌ونقل نیازمند شماره سفارش و شهر مقصد هستند.",
        "پاسخ رسمی و تغییر وضعیت پس از اتصال سرویس امکان‌پذیر است.",
      ],
      links: [
        { label: "تیکت‌های خریدار", href: "/buyer/support" },
        { label: "پشتیبانی تأمین‌کننده", href: "/seller/support" },
      ],
    },
  ],
};

export default function AdminSupportPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
