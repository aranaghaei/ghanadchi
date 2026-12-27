import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · کیفیت کاتالوگ",
  title: "بازبینی محصولات",
  description: "نمونه کالاهای کاتالوگ و ساختار بازبینی مشخصات، پله قیمتی و اطلاعات نگهداری.",
  action: { label: "دسته‌بندی‌ها", href: "/admin/categories" },
  metrics: [
    { label: "کالاهای نمونه", value: toPersianDigits(DEMO_PRODUCTS.length), detail: "کاتالوگ پیش‌نمایش" },
    { label: "در انتظار بازبینی", value: "۲ مورد", detail: "صف نمونه" },
    { label: "ردشده", value: "۰ مورد", detail: "سرویس بازبینی متصل نیست" },
    { label: "تأیید رسمی کالا", value: "انجام نشده", detail: "پس از اتصال سرویس" },
  ],
  panels: [
    {
      kind: "table",
      title: "فهرست کالاهای نمونه برای بازبینی",
      columns: ["کالا", "تأمین‌کننده", "دسته", "قیمت پایه", "وضعیت"],
      rows: DEMO_PRODUCTS.slice(0, 8).map((product, index) => [
        { href: `/products/${product.slug}`, label: product.title },
        product.supplierName,
        product.categoryName,
        formatToman(product.basePrice),
        index < 2
          ? { status: "pending", label: "در انتظار بازبینی" }
          : { status: "approved", label: "نمونه تأییدشده" },
      ]),
    },
    {
      kind: "guide",
      title: "معیارهای پذیرش کالا",
      items: [
        "شفافیت واحد اندازه‌گیری، حداقل سفارش و پله‌های قیمتی",
        "صحت مشخصات فنی و شرایط نگهداری کالاهای حساس به دما",
        "عدم تکرار کالا با نام و مشخصات مشابه در کاتالوگ",
      ],
      links: [
        { label: "برندها", href: "/admin/brands" },
        { label: "مدیریت محصولات تأمین‌کننده", href: "/seller/products" },
      ],
    },
  ],
};

export default function AdminProductModerationPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
