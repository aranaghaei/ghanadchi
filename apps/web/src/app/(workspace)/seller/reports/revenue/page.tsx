import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { RevenueReportClient } from "../../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · مالی و تحلیل",
  title: "تحلیل درآمد",
  description: "درآمد فروش، کارمزد، تسویه‌شده و مبالغ آماده پرداخت فروشگاه شما از داده واقعی سفارش‌ها و تسویه‌ها.",
  demoNotice: false,
  action: { label: "گزارش فروش", href: "/seller/reports/sales" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "درباره این گزارش",
      items: [
        "فروش کل از سفارش‌های غیرلغوشده فروشگاه محاسبه می‌شود.",
        "درآمد خالص و کارمزد از رکوردهای تسویه فروشنده خوانده می‌شود.",
        "برای مشاهده پرداخت‌ها و درخواست تسویه به صفحه پرداخت‌ها بروید.",
      ],
      links: [
        { label: "پرداخت‌ها", href: "/seller/payments" },
        { label: "گزارش فروش", href: "/seller/reports/sales" },
      ],
    },
  ],
};

export default function SellerRevenueReportPage() {
  return <WorkspacePage blueprint={blueprint}><RevenueReportClient /></WorkspacePage>;
}
