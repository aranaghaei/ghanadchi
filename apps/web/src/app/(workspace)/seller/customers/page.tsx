import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { CustomersClient } from "../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · ارتباط با خریداران",
  title: "مشتریان",
  description: "فهرست خریداران واقعی از سفارش‌های همین فروشگاه؛ تعداد سفارش، مبلغ خرید، آخرین خرید و وضعیت همکاری.",
  demoNotice: false,
  action: { label: "سفارش‌ها", href: "/seller/orders" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "حریم خصوصی اطلاعات خریدار",
      items: [
        "این فهرست از سفارش‌های فروشگاه شما استخراج می‌شود و سفارش‌های فروشندگان دیگر در آن دیده نمی‌شود.",
        "سفارش‌های لغو یا ردشده در تعداد و مبلغ خرید محاسبه نمی‌شوند.",
        "اطلاعات تماس خریداران در این صفحه نمایش داده نمی‌شود.",
      ],
      links: [
        { label: "پیام‌ها", href: "/seller/messages" },
        { label: "سفارش‌ها", href: "/seller/orders" },
      ],
    },
  ],
};

export default function SellerCustomersPage() {
  return <WorkspacePage blueprint={blueprint}><CustomersClient /></WorkspacePage>;
}
