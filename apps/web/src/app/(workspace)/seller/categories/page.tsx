import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { DEMO_CATEGORIES, DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";

const blueprint: WorkspaceBlueprint = {
  eyebrow: "فضای تأمین‌کننده · ساختار کاتالوگ",
  title: "دسته‌بندی کالاها",
  description: "دسته‌هایی که کالاهای تأمین‌کننده در آن‌ها تعریف می‌شوند و تعداد نمونه کالاهای هر دسته.",
  action: { label: "مدیریت محصولات", href: "/seller/products" },
  panels: [
    {
      kind: "table",
      title: "دسته‌بندی‌های نمونه",
      columns: ["دسته", "پیوند عمومی", "تعداد کالا در پیش‌نمایش", "وضعیت"],
      rows: DEMO_CATEGORIES.map((category) => [
        category.title,
        { href: `/categories/${category.slug}`, label: "مشاهده در بازار" },
        toPersianDigits(DEMO_PRODUCTS.filter((product) => product.categorySlug === category.slug).length),
        { status: "approved", label: "نمونه فعال" },
      ]),
    },
    {
      kind: "guide",
      title: "تخصیص دسته در سرویس رسمی",
      items: [
        "هر کالا تنها در یک دسته اصلی قرار می‌گیرد و می‌تواند برچسب‌های تکمیلی داشته باشد.",
        "ایجاد دسته اختصاصی تأمین‌کننده پس از تأیید کاتالوگ و بازبینی مدیریت امکان‌پذیر است.",
      ],
      links: [
        { label: "همه دسته‌ها", href: "/categories" },
        { label: "بازبینی محصولات (مدیریت)", href: "/admin/products/moderation" },
      ],
    },
  ],
};

export default function SellerCategoriesPage() {
  return <WorkspacePage blueprint={blueprint} />;
}
