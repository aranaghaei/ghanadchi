import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";

const lowStock = DEMO_PRODUCTS.filter((product) => product.stockState === "low_stock");
const outOfStock = DEMO_PRODUCTS.filter((product) => product.stockState === "out_of_stock");

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · انبار",
  title: "موجودی انبار",
  description: "نمایش وضعیت موجودی نمونه کالاها و هشدارهای کم‌موجودی پیش از اتصال سرویس انبار.",
  action: { label: "کنترل موجودی", href: "/seller/stock" },
  metrics: [
    { label: "کالاهای نمونه", value: toPersianDigits(DEMO_PRODUCTS.length), detail: "کاتالوگ پیش‌نمایش" },
    { label: "موجود", value: toPersianDigits(DEMO_PRODUCTS.filter((p) => p.stockState === "in_stock").length), detail: "وضعیت نمونه" },
    { label: "موجودی کم", value: toPersianDigits(lowStock.length), detail: "نیاز به بررسی" },
    { label: "ناموجود", value: toPersianDigits(outOfStock.length), detail: "توقف نمایش در کاتالوگ" },
  ],
  panels: [
    {
      kind: "table",
      title: "جدول موجودی نمونه",
      columns: ["کالا", "واحد", "موجودی", "حداقل سفارش", "وضعیت"],
      rows: DEMO_PRODUCTS.map((product) => [
        product.title,
        product.unit,
        toPersianDigits(product.stockQuantity),
        toPersianDigits(product.minOrderQuantity),
        {
          status: product.stockState,
          label: product.stockState === "in_stock" ? "موجود" : product.stockState === "low_stock" ? "موجودی کم" : "ناموجود",
        },
      ]),
    },
    {
      kind: "list",
      title: "هشدارهای موجودی",
      items: [...lowStock, ...outOfStock].map((product) => ({
        title: product.title,
        meta: `${toPersianDigits(product.stockQuantity)} ${product.unit} باقی‌مانده`,
        description: "مقدار فوق بر اساس داده نمایشی کاتالوگ است و با انبار واقعی همگام‌سازی نشده است.",
        badge: {
          status: product.stockState,
          label: product.stockState === "low_stock" ? "موجودی کم" : "ناموجود",
        },
      })),
    },
  ],
  sidebar: [
    {
      kind: "guide",
      title: "سیاست‌های پیشنهادی انبار",
      items: [
        "تعیین آستانه هشدار برای هر کالا بر اساس میانگین فروش هفتگی.",
        "جدا نگه داشتن موجودی رزروشده سفارش‌ها از موجودی قابل فروش.",
        "ثبت علت تغییر موجودی برای کالاهای حساس به دما و تاریخ مصرف.",
      ],
      links: [
        { label: "کنترل موجودی", href: "/seller/stock" },
        { label: "سفارش‌ها", href: "/seller/orders" },
      ],
    },
  ],
};

export default function SellerInventoryPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
