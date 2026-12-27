import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { ADMIN_METRICS, ADMIN_VERIFICATION_QUEUE } from "@/lib/mock/workspace";
import { DEMO_ORDERS } from "@/lib/mock/workspace";
import { formatJalaliDateTime, formatToman } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · نمای کلی",
  title: "داشبورد مدیریت",
  description: "شاخص‌های نمونه پلتفرم، صف احراز هویت و سفارش‌های اخیر پیش از اتصال سرویس‌های مدیریتی.",
  action: { label: "بررسی احراز هویت", href: "/admin/sellers/verification" },
  metrics: ADMIN_METRICS.map((metric) => ({ label: metric.label, value: metric.value, detail: metric.detail })),
  panels: [
    {
      kind: "table",
      title: "آخرین سفارش‌های نمونه پلتفرم",
      columns: ["شماره", "تاریخ", "خریدار", "تأمین‌کننده", "مبلغ", "وضعیت"],
      rows: DEMO_ORDERS.map((order) => [
        { href: "/admin/orders", label: order.code },
        formatJalaliDateTime(order.createdAt),
        order.buyerName,
        order.supplierName,
        formatToman(order.total),
        { status: order.status, label: order.status === "shipped" ? "ارسال شده" : order.status === "delivered" ? "تحویل شده" : "در انتظار پرداخت" },
      ]),
    },
    {
      kind: "list",
      title: "درخواست‌های احراز هویت در صف",
      items: ADMIN_VERIFICATION_QUEUE.map((item) => ({
        title: item.name,
        meta: `${item.city} · ارسال ${item.submittedAt}`,
        description: `${item.documents} سند نمونه برای بازبینی ثبت شده است.`,
        href: "/admin/sellers/verification",
        badge: { status: "pending", label: "در انتظار بازبینی" },
      })),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "مسیرهای نظارتی",
      items: [
        "بازبینی مدارک تأمین‌کنندگان و تصمیم‌گیری احراز هویت",
        "نظارت بر سفارش‌ها، پرداخت‌ها، اختلافات و بازگشت وجه",
        "مدیریت کاتالوگ، دسته‌ها، برندها و نقش‌های دسترسی",
      ],
      links: [
        { label: "تحلیل و گزارش‌ها", href: "/admin/analytics" },
        { label: "مدیریت کاربران", href: "/admin/users" },
        { label: "تنظیمات پلتفرم", href: "/admin/settings" },
        { label: "کنترل دسترسی", href: "/admin/access-control" },
      ],
    },
  ],
};

export default function AdminDashboardPage() {
  return (
    <WorkspacePage blueprint={blueprint}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)" }}>
        <Link href="/admin/sellers/verification" className={buttonClasses("primary", "sm")}>بازبینی احراز هویت</Link>
        <Link href="/admin/orders" className={buttonClasses("secondary", "sm")}>نظارت بر سفارش‌ها</Link>
      </div>
    </WorkspacePage>
  );
}
