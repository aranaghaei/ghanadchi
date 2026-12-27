import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { formatJalaliDateTime, formatToman } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · جریان مالی",
  title: "تراکنش‌ها",
  description: "ساختار ردیابی تراکنش‌های مالی و شناسه مرجع پیش از اتصال سرویس درگاه و تسویه.",
  metrics: [
    { label: "تراکنش واقعی", value: "۰ مورد", detail: "درگاه متصل نیست" },
    { label: "شناسه مرجع ثبت‌شده", value: "۰ مورد", detail: "داده نمونه" },
    { label: "مبلغ نمونه پرداخت‌شده", value: formatToman(11567500), detail: "دو سفارش نمونه" },
    { label: "جست‌وجوی تراکنش", value: "غیرفعال", detail: "پس از اتصال سرویس" },
  ],
  panels: [
    {
      kind: "table",
      title: "نمونه رکوردهای تراکنش (غیرمعتبر)",
      columns: ["شناسه نمونه", "زمان", "طرف", "نوع", "مبلغ", "وضعیت"],
      rows: [
        ["تراکنش-نمونه-۰۱", formatJalaliDateTime("2026-12-21T10:35:00Z"), "قنادی نگار", "پرداخت سفارش", formatToman(8274500), { status: "paid", label: "نمونه" }],
        ["تراکنش-نمونه-۰۲", formatJalaliDateTime("2026-12-17T08:20:00Z"), "قنادی نگار", "پرداخت سفارش", formatToman(3293000), { status: "paid", label: "نمونه" }],
        ["تراکنش-نمونه-۰۳", formatJalaliDateTime("2026-12-26T12:05:00Z"), "قنادی نگار", "تلاش پرداخت", formatToman(1691000), { status: "pending_payment", label: "انجام نشد" }],
      ],
    },
    {
      kind: "guide",
      title: "ستون‌های موردنیاز پس از اتصال",
      items: [
        "شناسه مرجع درگاه، شماره سفارش و نام حساب ذی‌نفع",
        "زمان دقیق ثبت، وضعیت تسویه و مبلغ خالص پس از کارمزد",
        "امکان جست‌وجو بر اساس شماره همراه، شماره سفارش و بازه تاریخ جلالی",
      ],
      links: [
        { label: "نظارت پرداخت‌ها", href: "/admin/payments" },
        { label: "بازگشت وجه", href: "/admin/refunds" },
      ],
    },
  ],
};

export default function AdminTransactionsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
