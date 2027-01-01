import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { PricingManager } from "../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · پله‌های عمده",
  title: "قیمت پله‌ای عمده",
  description: "پله‌های قیمت را بر اساس تعداد سفارش برای هر کالا تعریف و ذخیره کنید.",
  demoNotice: false,
  action: { label: "قیمت‌گذاری پایه", href: "/seller/pricing" },
  panels: [],
  sidebar: [
    {
      kind: "guide",
      title: "راهنمای پله‌بندی",
      items: [
        "حداقل تعداد پله‌ها باید صعودی و بدون هم‌پوشانی باشد؛ فقط آخرین پله می‌تواند بدون حداکثر تعداد باشد.",
        "پله‌ها روی سرور اعتبارسنجی می‌شوند و قیمت سبد خرید و سفارش فقط با همین پله‌ها محاسبه می‌شود.",
        "قیمت ارسالی از مرورگر در محاسبه سفارش استفاده نمی‌شود.",
      ],
      links: [
        { label: "حداقل سفارش", href: "/seller/moq" },
        { label: "مشاهده کاتالوگ", href: "/products" },
      ],
    },
  ],
};

export default function SellerWholesalePricingPage() {
  return <WorkspacePage blueprint={blueprint}><PricingManager /></WorkspacePage>;
}
