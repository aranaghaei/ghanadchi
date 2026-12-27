import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_TICKETS } from "@/lib/mock/workspace";
import { formatJalaliDateTime } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · پشتیبانی",
  title: "تیکت‌های پشتیبانی",
  description: "ساختار پیگیری درخواست‌های پشتیبانی و وضعیت آن‌ها پیش از اتصال سرویس تیکت.",
  action: { label: "تماس با ما", href: "/contact" },
  metrics: [
    { label: "تیکت‌های نمونه", value: "۲ مورد", detail: "داده نمایشی" },
    { label: "در حال بررسی", value: "۱ مورد", detail: "حمل‌ونقل" },
    { label: "حل‌شده", value: "۱ مورد", detail: "مالی" },
    { label: "ثبت تیکت واقعی", value: "غیرفعال", detail: "سرویس پشتیبانی متصل نیست" },
  ],
  panels: [
    {
      kind: "table",
      title: "فهرست تیکت‌های نمونه",
      columns: ["شناسه", "موضوع", "دسته", "آخرین بروزرسانی", "وضعیت"],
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
      title: "پیش از ثبت درخواست رسمی",
      items: [
        "شماره سفارش، نام کالا و شرح دقیق اختلاف را آماده کنید.",
        "برای مسائل مالی، شناسه پیش‌فاکتور را نیز ذکر نمایید.",
        "در نسخه فعلی می‌توانید متن درخواست را در صفحه تماس با ما اعتبارسنجی کنید؛ پیام ارسال نمی‌شود.",
      ],
      links: [
        { label: "فرم تماس", href: "/contact" },
        { label: "سؤالات متداول", href: "/faq" },
        { label: "مرکز راهنمایی", href: "/help" },
      ],
    },
  ],
};

export default function BuyerSupportPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
