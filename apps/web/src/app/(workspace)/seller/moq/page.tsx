import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · شرایط سفارش",
  title: "حداقل سفارش",
  description: "حداقل مقدار قابل سفارش هر کالا و نسبت آن به موجودی نمونه انبار.",
  action: { label: "موجودی انبار", href: "/seller/inventory" },
  metrics: [
    { label: "کالاهای نمونه", value: toPersianDigits(DEMO_PRODUCTS.length), detail: "با حداقل سفارش" },
    { label: "کمترین حداقل سفارش", value: `${toPersianDigits(Math.min(...DEMO_PRODUCTS.map((p) => p.minOrderQuantity)))} واحد`, detail: "در پیش‌نمایش" },
    { label: "بیشترین حداقل سفارش", value: `${toPersianDigits(Math.max(...DEMO_PRODUCTS.map((p) => p.minOrderQuantity)))} واحد`, detail: "در پیش‌نمایش" },
    { label: "تغییر حداقل سفارش", value: "غیرفعال", detail: "سرویس کاتالوگ متصل نیست" },
  ],
  panels: [
    {
      kind: "table",
      title: "حداقل سفارش و موجودی نمونه",
      columns: ["کالا", "واحد", "حداقل سفارش", "موجودی", "پوشش موجودی"],
      rows: DEMO_PRODUCTS.map((product) => [
        product.title,
        product.unit,
        toPersianDigits(product.minOrderQuantity),
        toPersianDigits(product.stockQuantity),
        `${toPersianDigits(Math.floor(product.stockQuantity / product.minOrderQuantity))} برابر حداقل`,
      ]),
    },
    {
      kind: "guide",
      title: "تعیین حداقل سفارش مناسب",
      items: [
        "حداقل سفارش نباید از حداقل بسته‌بندی تأمین‌کننده کمتر باشد.",
        "برای کالاهای حساس به دما، امکان عرضه نشدن باقی‌مانده بسته را در نظر بگیرید.",
        "سبد خرید پیش‌نمایش، رعایت حداقل سفارش را به‌صورت محلی بررسی می‌کند.",
      ],
      links: [
        { label: "سبد خرید", href: "/cart" },
        { label: "قیمت پله‌ای عمده", href: "/seller/wholesale-pricing" },
      ],
    },
  ],
};

export default function SellerMoqPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
