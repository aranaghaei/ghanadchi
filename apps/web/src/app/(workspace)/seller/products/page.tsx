import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { ProductEditorForm } from "../_components/SellerTools";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · کاتالوگ",
  title: "مدیریت محصولات",
  description: "فهرست کالاهای نمونه کاتالوگ و ساختار تعریف کالای جدید پیش از اتصال سرویس فروشگاه.",
  action: { label: "ورود گروهی کالا", href: "/seller/bulk" },
  metrics: [
    { label: "کالاهای نمونه", value: toPersianDigits(DEMO_PRODUCTS.length), detail: "از کاتالوگ پیش‌نمایش" },
    { label: "دسته‌های فعال", value: "۸ مورد", detail: "دسته‌بندی نمونه" },
    { label: "کالای تأییدشده رسمی", value: "۰ مورد", detail: "سرویس کاتالوگ متصل نیست" },
    { label: "امکان ویرایش زنده", value: "غیرفعال", detail: "پس از احراز هویت" },
  ],
  panels: [
    {
      kind: "table",
      title: "نمونه کالاهای کاتالوگ",
      columns: ["کالا", "دسته", "واحد", "قیمت پایه", "حداقل سفارش", "موجودی نمونه"],
      rows: DEMO_PRODUCTS.map((product) => [
        { href: `/products/${product.slug}`, label: product.title },
        product.categoryName,
        product.unit,
        formatToman(product.basePrice),
        toPersianDigits(product.minOrderQuantity),
        toPersianDigits(product.stockQuantity),
      ]),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "پیش از تعریف کالا",
      items: [
        "واحد اندازه‌گیری، حداقل سفارش و پله‌های قیمتی را مشخص کنید.",
        "شرایط نگهداری کالاهای حساس به دما را در توضیحات درج نمایید.",
      ],
      links: [
        { label: "قیمت پله‌ای عمده", href: "/seller/wholesale-pricing" },
        { label: "حداقل سفارش", href: "/seller/moq" },
        { label: "موجودی انبار", href: "/seller/inventory" },
      ],
    },
  ],
};

export default function SellerProductsPage() {
  return <WorkspacePage blueprint={blueprint}><ProductEditorForm /></WorkspacePage>;
}
