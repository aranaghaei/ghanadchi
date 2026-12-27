import type { Metadata } from "next";
import { CategoryCard } from "@/components/marketplace/EntityCards";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "دسته‌بندی کالاها" };

interface ApiCategory {
  id: string; name: string; slug: string; description: string | null; iconKey: string | null;
  isActive: boolean; _count?: { products: number };
}

async function getCategories(): Promise<ApiCategory[]> {
  const baseUrl = (process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1").replace(/\/+$/, "");
  try {
    const response = await fetch(`${baseUrl}/catalog/categories`, { next: { revalidate: 60 } });
    if (!response.ok) return [];
    return await response.json() as ApiCategory[];
  } catch { return []; }
}

export default async function CategoriesPage() {
  const categories = await getCategories();
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "دسته‌بندی کالاها" }]} />
        <PageTitle eyebrow="فهرست دسته‌ها" title="دسته‌بندی محصولات قنادی" description="دسته‌بندی‌شده بر اساس نیاز کارگاه‌های حرفه‌ای، از مواد اولیه تا ابزار و بسته‌بندی." />
      </div>
      {categories.length ? <div className={styles.cardGrid} style={{ marginBlockStart: "var(--space-6)" }}>
        {categories.map((category) => <CategoryCard key={category.id} category={{
          slug: category.slug, title: category.name, description: category.description ?? "",
          icon: category.iconKey ?? "◆", productCount: category._count?.products ?? 0, subcategories: [],
        }} />)}
      </div> : <p role="status" style={{ marginBlockStart: "var(--space-6)" }}>در حال حاضر دسته‌بندی فعالی برای نمایش وجود ندارد.</p>}
    </div>
  );
}
