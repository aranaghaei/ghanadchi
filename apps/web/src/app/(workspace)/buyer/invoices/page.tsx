import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_ORDERS, ORDER_STATUS_LABELS } from "@/lib/mock/workspace";
import { formatJalaliDate, formatToman } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · اسناد",
  title: "فاکتورها",
  description: "ساختار فهرست فاکتورها و پیش‌فاکتورهای نمونه پیش از اتصال سرویس صدور سند رسمی.",
  metrics: [
    { label: "سند نمونه", value: "۳ مورد", detail: "مرتبط با سفارش‌های نمونه" },
    { label: "پیش‌فاکتور بدون پرداخت", value: "۱ مورد", detail: "برای قنادچی-۱۴۰۴-۱۰۴۵" },
    { label: "فاکتور رسمی صادرشده", value: "۰ مورد", detail: "سرویس صدور متصل نیست" },
    { label: "امکان چاپ رسمی", value: "غیرفعال", detail: "پس از اتصال سرویس مالی" },
  ],
  panels: [
    {
      kind: "table",
      title: "فهرست اسناد نمونه",
      columns: ["شناسه سند", "سفارش مرتبط", "تاریخ", "مبلغ", "نوع سند", "وضعیت"],
      rows: DEMO_ORDERS.map((order, index) => [
        `INV-نمونه-${index + 1}`,
        order.code,
        formatJalaliDate(order.createdAt),
        formatToman(order.total),
        order.paymentStatus === "unpaid" ? "پیش‌فاکتور" : "فاکتور نمایشی",
        { status: order.status, label: ORDER_STATUS_LABELS[order.status] ?? order.status },
      ]),
    },
    {
      kind: "detail",
      title: "اطلاعات موردنیاز صدور فاکتور رسمی",
      subtitle: "پس از اتصال سرویس، این فیلدها از اطلاعات کسب‌وکار خوانده می‌شوند.",
      rows: [
        { label: "نام رسمی خریدار", value: "از فضای اطلاعات کسب‌وکار" },
        { label: "شناسه ملی / کد اقتصادی", value: "در انتظار تکمیل و تأیید" },
        { label: "نشانی و کد پستی", value: "از نشانی پیش‌فرض" },
        { label: "مالیات و عوارض", value: "محاسبه پس از تعرفه رسمی" },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "درخواست فاکتور",
      items: [
        "اطلاعات کسب‌وکار خود را پیش از اتصال سرویس در فضای خریدار تکمیل کنید.",
        "برای درخواست نمونه همکاری می‌توانید یک تیکت پشتیبانی آماده کنید.",
      ],
      links: [
        { label: "اطلاعات کسب‌وکار", href: "/buyer/profile/business" },
        { label: "تیکت‌های پشتیبانی", href: "/buyer/support" },
      ],
    },
  ],
};

export default function BuyerInvoicesPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
