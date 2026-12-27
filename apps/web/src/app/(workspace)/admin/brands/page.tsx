import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_BRANDS, DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "مدیریت پلتفرم · برندها",
  title: "برندها",
  description: "فهرست برندهای نمونه کاتالوگ و تعداد کالاهای مرتبط با هر برند.",
  action: { label: "همه برندها", href: "/brands" },
  panels: [
    {
      kind: "table",
      title: "برندهای نمونه",
      columns: ["برند", "پیوند", "تعداد کالا", "وضعیت"],
      rows: DEMO_BRANDS.map((brand) => [
        brand.title,
        { href: `/brands/${brand.slug}`, label: "مشاهده" },
        toPersianDigits(DEMO_PRODUCTS.filter((product) => product.brandSlug === brand.slug).length),
        { status: "approved", label: "فعال (نمونه)" },
      ]),
    },
    {
      kind: "guide",
      title: "مدیریت برندها",
      items: [
        "افزودن برند جدید و مستندسازی نام رسمی و کشور سازنده پس از اتصال سرویس.",
        "یک‌پارچه‌سازی نام‌های مشابه برای جلوگیری از تکرار در کاتالوگ.",
      ],
      links: [
        { label: "مدیریت محصولات", href: "/admin/products/moderation" },
        { label: "دسته‌بندی‌ها", href: "/admin/categories" },
      ],
    },
  ],
};

export default function AdminBrandsPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
