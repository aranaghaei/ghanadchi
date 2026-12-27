import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { WholesaleTierCalculator } from "../_components/SellerTools";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · پله‌های عمده",
  title: "قیمت پله‌ای عمده",
  description: "تعریف و پیش‌نمایش پله‌های قیمتی بر اساس حجم سفارش، همراه با محاسبه‌گر محلی تخفیف.",
  action: { label: "قیمت‌گذاری پایه", href: "/seller/pricing" },
  panels: [
    {
      kind: "table",
      title: "پله‌های نمونه کاتالوگ",
      columns: ["کالا", "واحد", "پله ۱", "پله ۲", "پله ۳"],
      rows: DEMO_PRODUCTS.map((product) => [
        product.title,
        product.unit,
        ...product.wholesaleTiers.slice(0, 3).map((tier) => `از ${toPersianDigits(tier.minQuantity)}: ${formatToman(tier.unitPrice)}`),
      ]),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "راهنمای پله‌بندی",
      items: [
        "پله‌ها باید بر اساس تعداد صعودی و بدون تکرار در حداقل تعداد تنظیم شوند.",
        "محاسبه‌گر بالا فقط برای بررسی ساختار است و قیمتی را در کاتالوگ تغییر نمی‌دهد.",
        "قیمت نهایی سفارش پس از اتصال سرویس، بر اساس پله منطبق با مقدار سفارش محاسبه می‌شود.",
      ],
      links: [
        { label: "حداقل سفارش", href: "/seller/moq" },
        { label: "مشاهده کاتالوگ", href: "/products" },
      ],
    },
  ],
};

export default function SellerWholesalePricingPage() {
  return <WorkspacePage blueprint={blueprint}><WholesaleTierCalculator /></WorkspacePage>;
}
