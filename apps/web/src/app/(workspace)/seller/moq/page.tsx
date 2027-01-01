import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { MoqManager } from "../_components/SellerOperations";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · شرایط سفارش",
  title: "حداقل سفارش",
  description: "حداقل تعداد قابل سفارش هر کالا را ویرایش کنید؛ این محدودیت در سبد خرید و ثبت سفارش اعمال می‌شود.",
  demoNotice: false,
  action: { label: "موجودی انبار", href: "/seller/inventory" },
  panels: [
    {
      kind: "guide",
      title: "نکات تعیین حداقل سفارش",
      items: [
        "حداقل سفارش نباید از حداقل بسته‌بندی تأمین‌کننده کمتر باشد.",
        "سبد خرید و ثبت سفارش، حداقل سفارش را روی سرور بررسی می‌کنند و مقدار کمتر از آن پذیرفته نمی‌شود.",
        "برای تعیین قیمت‌های پله‌ای بر اساس تعداد، از صفحه قیمت پله‌ای عمده استفاده کنید.",
      ],
      links: [
        { label: "قیمت پله‌ای عمده", href: "/seller/wholesale-pricing" },
        { label: "مدیریت محصولات", href: "/seller/products" },
      ],
    },
  ],
};

export default function SellerMoqPage() {
  return <WorkspacePage blueprint={blueprint}><MoqManager /></WorkspacePage>;
}
