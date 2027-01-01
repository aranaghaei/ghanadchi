import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { SalesReportClient } from "../../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · گزارش‌ها",
  title: "گزارش فروش",
  description: "گزارش حجم و ارزش فروش فروشگاه شما بر اساس دسته کالا و بازه زمانی انتخاب‌شده.",
  demoNotice: false,
  action: { label: "تحلیل درآمد", href: "/seller/reports/revenue" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "درباره این گزارش",
      items: [
        "ارقام فقط از سفارش‌های همین فروشگاه محاسبه می‌شود و سفارش‌های لغو یا ردشده در آن نیستند.",
        "بازه پیش‌فرض ۹۰ روز گذشته است؛ می‌توانید بازه دلخواه را انتخاب کنید.",
        "روند روزانه ۱۴ روز پایانی بازه را نشان می‌دهد.",
      ],
      links: [
        { label: "سفارش‌ها", href: "/seller/orders" },
        { label: "تحلیل درآمد", href: "/seller/reports/revenue" },
      ],
    },
  ],
};

export default function SellerSalesReportPage() {
  return <WorkspacePage blueprint={blueprint}><SalesReportClient /></WorkspacePage>;
}
