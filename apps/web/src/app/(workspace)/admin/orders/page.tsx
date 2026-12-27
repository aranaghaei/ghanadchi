import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_ORDERS, ORDER_STATUS_LABELS } from "@/lib/mock/workspace";
import { formatJalaliDateTime, formatToman } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · نظارت معاملات",
  title: "سفارش‌ها",
  description: "نظارت بر جریان سفارش‌های نمونه، وضعیت پرداخت و شهرهای تحویل.",
  action: { label: "نظارت پرداخت‌ها", href: "/admin/payments" },
  metrics: [
    { label: "سفارش نمونه", value: "۳ مورد", detail: "داده نمایشی" },
    { label: "در انتظار تأیید", value: "۱ مورد", detail: "قنادچی-۱۴۰۴-۱۰۴۵" },
    { label: "ارسال‌شده", value: "۱ مورد", detail: "قنادچی-۱۴۰۴-۱۰۴۲" },
    { label: "مداخله رسمی", value: "غیرفعال", detail: "سرویس سفارش متصل نیست" },
  ],
  panels: [
    {
      kind: "table",
      title: "جدول سفارش‌های نمونه",
      columns: ["شماره", "تاریخ", "خریدار", "تأمین‌کننده", "مبلغ", "وضعیت"],
      rows: DEMO_ORDERS.map((order) => [
        { href: "/order-confirmation", label: order.code },
        formatJalaliDateTime(order.createdAt),
        order.buyerName,
        order.supplierName,
        formatToman(order.total),
        { status: order.status, label: ORDER_STATUS_LABELS[order.status] ?? order.status },
      ]),
    },
    {
      kind: "guide",
      title: "ابزارهای نظارتی آینده",
      items: [
        "تغییر وضعیت سفارش با ثبت دلیل در گزارش فعالیت‌ها",
        "تعیین تکلیف سفارش‌های معلق میان خریدار و تأمین‌کننده",
        "پیگیری سرعت آماده‌سازی و تحویل بر اساس شهر و روش ارسال",
      ],
      links: [
        { label: "حمل‌ونقل", href: "/admin/shipping" },
        { label: "اختلافات", href: "/admin/disputes" },
        { label: "بازگشت وجه", href: "/admin/refunds" },
      ],
    },
  ],
};

export default function AdminOrdersPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
