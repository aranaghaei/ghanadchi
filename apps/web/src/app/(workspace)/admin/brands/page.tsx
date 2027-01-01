import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { getServerBrands, type PublicBrand } from "@/lib/api/catalog";
import { toPersianDigits } from "@/lib/format/persian";

export default async function AdminBrandsPage() {
  let brands: PublicBrand[] = [];
  try { brands = await getServerBrands(); } catch { /* empty state */ }

  const blueprint: WorkspaceBlueprint = {
    eyebrow: "مدیریت پلتفرم · برندها",
    title: "برندها",
    description: "فهرست برندهای ثبت‌شده در پایگاه داده و تعداد کالاهای فعال مرتبط با هر برند.",
    demoNotice: false,
    action: { label: "همه برندها", href: "/brands" },
    panels: [
      {
        kind: "table",
        title: "برندهای ثبت‌شده",
        columns: ["برند", "کشور سازنده", "تعداد کالای فعال", "پیوند"],
        rows: brands.map((brand) => [
          brand.name,
          brand.originCountry ?? "نامشخص",
          toPersianDigits(brand.productCount),
          { href: `/brands/${brand.slug}`, label: "مشاهده" },
        ]),
      },
      {
        kind: "guide",
        title: "مدیریت برندها",
        items: [
          "برندها همراه با محصولات فروشندگان در پایگاه داده ثبت می‌شوند.",
          "برای ایجاد برند جدید از فرم ثبت کالای فروشنده یا ابزارهای مدیریت کاتالوگ استفاده کنید.",
        ],
        links: [
          { label: "مدیریت محصولات", href: "/admin/products/moderation" },
          { label: "دسته‌بندی‌ها", href: "/admin/categories" },
        ],
      },
    ],
  };

  return <WorkspacePage blueprint={blueprint} />;
}
