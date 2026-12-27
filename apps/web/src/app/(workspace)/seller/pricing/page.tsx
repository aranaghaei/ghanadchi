import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · قیمت",
  title: "قیمت‌گذاری",
  description: "قیمت پایه هر واحد و آخرین پله عمده نمونه کالاها پیش از اتصال سرویس قیمت‌گذاری.",
  action: { label: "قیمت پله‌ای عمده", href: "/seller/wholesale-pricing" },
  metrics: [
    { label: "کالای دارای قیمت نمونه", value: toPersianDigits(DEMO_PRODUCTS.length), detail: "داده کاتالوگ" },
    { label: "واحد پول", value: "تومان", detail: "قالب ایرانی" },
    { label: "تغییر قیمت زنده", value: "غیرفعال", detail: "سرویس قیمت‌گذاری متصل نیست" },
    { label: "تأییدیه قیمتی", value: "صادر نشده", detail: "پیش‌فاکتور رسمی" },
  ],
  panels: [
    {
      kind: "table",
      title: "قیمت پایه و پله نهایی",
      columns: ["کالا", "واحد", "قیمت پایه", "پله نهایی (از)", "قیمت پله نهایی"],
      rows: DEMO_PRODUCTS.map((product) => {
        const lastTier = product.wholesaleTiers[product.wholesaleTiers.length - 1];
        return [
          product.title,
          product.unit,
          formatToman(product.basePrice),
          toPersianDigits(lastTier?.minQuantity ?? 1),
          formatToman(lastTier?.unitPrice ?? product.basePrice),
        ];
      }),
    },
    {
      kind: "guide",
      title: "اصول قیمت‌گذاری عمده",
      items: [
        "قیمت پایه را بر اساس بسته‌بندی استاندارد و هزینه آماده‌سازی تعریف کنید.",
        "پله‌ها را متناسب با ظرفیت تولید و حجم سفارش‌های واقعی تنظیم نمایید.",
        "پس از اتصال سرویس، تغییر قیمت بر سفارش‌های ثبت‌شده اثر نخواهد داشت.",
      ],
      links: [
        { label: "محاسبه‌گر پله قیمتی", href: "/seller/wholesale-pricing" },
        { label: "حداقل سفارش", href: "/seller/moq" },
      ],
    },
  ],
};

export default function SellerPricingPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
