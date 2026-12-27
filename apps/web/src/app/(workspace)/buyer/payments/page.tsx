import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_ORDERS } from "@/lib/mock/workspace";
import { formatJalaliDateTime, formatToman } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای خریدار · مالی",
  title: "پرداخت‌ها",
  description: "نمایش وضعیت پرداخت نمونه سفارش‌ها و انتظار برای اتصال درگاه و سرویس تسویه.",
  notice: {
    tone: "danger",
    title: "هیچ پرداختی در پیش‌نمایش انجام نمی‌شود",
    body: "رکوردهای پرداخت زیر صرفاً نمونه هستند و نباید به‌عنوان سابقه مالی یا رسید معتبر مورد استفاده قرار گیرند.",
  },
  metrics: [
    { label: "پرداخت‌شده (نمونه)", value: formatToman(DEMO_ORDERS.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0)), detail: "دو سفارش نمونه" },
    { label: "در انتظار پرداخت", value: formatToman(DEMO_ORDERS.filter((o) => o.paymentStatus === "unpaid").reduce((s, o) => s + o.total, 0)), detail: "یک پیش‌فاکتور نمونه" },
    { label: "درگاه متصل", value: "۰ مورد", detail: "در انتظار پیاده‌سازی بک‌اند" },
    { label: "تراکنش واقعی", value: "۰ مورد", detail: "ثبت نمی‌شود" },
  ],
  panels: [
    {
      kind: "table",
      title: "وضعیت تسویه سفارش‌های نمونه",
      columns: ["شماره سفارش", "تاریخ", "مبلغ", "روش انتخابی", "وضعیت نمونه"],
      rows: DEMO_ORDERS.map((order, index) => [
        order.code,
        formatJalaliDateTime(order.createdAt),
        formatToman(order.total),
        index === 2 ? "انتخاب نشده" : "انتقال بانکی (نمونه)",
        { status: order.paymentStatus, label: order.paymentStatus === "paid" ? "پرداخت‌شده (نمونه)" : "پرداخت‌نشده" },
      ]),
    },
    {
      kind: "steps",
      title: "چرخه پرداخت پس از اتصال سرویس",
      items: [
        { title: "صدور پیش‌فاکتور", description: "پس از تأیید موجودی و هزینه حمل، پیش‌فاکتور رسمی با مبلغ نهایی صادر می‌شود." },
        { title: "انتخاب روش پرداخت", description: "انتقال بانکی یا درگاه آنلاین با ثبت شناسه مرجع و وضعیت پرداخت." },
        { title: "تأیید و پیگیری سفارش", description: "تأیید پرداخت به‌صورت خودکار وضعیت سفارش را به تأمین‌کننده اعلام می‌کند." },
      ],
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "نکات امنیتی",
      items: [
        "هیچ شماره کارت، شبا یا اطلاعات بانکی را در پیش‌نمایش وارد نکنید.",
        "رسیدهای نمونه این صفحه فاقد اعتبار حسابداری هستند.",
      ],
      links: [
        { label: "فاکتورها", href: "/buyer/invoices" },
        { label: "تاریخچه سفارش‌ها", href: "/buyer/orders" },
      ],
    },
  ],
};

export default function BuyerPaymentsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
