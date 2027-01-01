import type { Metadata } from "next";
import Link from "next/link";
import { CategoryCard } from "@/components/marketplace/EntityCards";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { countCategoryTreeProducts, type PublicCategory } from "@/lib/api/catalog";
import { getServerCategories } from "@/lib/api/catalog-server";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "دسته‌بندی کالاها" };

async function getCategories(): Promise<PublicCategory[]> {
  try { return await getServerCategories(); } catch { return []; }
}

import { Suspense } from "react";
import { LoadingState } from "@/components/ui/Feedback";

export default function CategoriesPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "دسته‌بندی کالاها" }]} />
        <PageTitle eyebrow="فهرست دسته‌ها" title="دسته‌بندی محصولات قنادی" description="دسته‌بندی‌شده بر اساس نیاز کارگاه‌های حرفه‌ای، از مواد اولیه تا ابزار و بسته‌بندی." />
      </div>
      <Suspense fallback={<LoadingState label="در حال بارگذاری دسته‌بندی‌ها..." />}>
        <CategoriesPageContent />
      </Suspense>
    </div>
  );
}

async function CategoriesPageContent() {
  const categories = await getCategories();
  return (
    <>
      {categories.length ? (
        <div className={styles.categoryGrid} style={{ marginBlockStart: "var(--space-6)" }}>
          {categories.map((category) => {
            const children = category.children ?? [];
            const productCount = countCategoryTreeProducts(category);
            return (
              <article key={category.id} className={styles.categoryGroup}>
                <CategoryCard category={{
                  slug: category.slug, name: category.name, description: category.description ?? "",
                  iconKey: category.iconKey, imageKey: category.imageKey ?? null,
                  productCount,
                }} />
                {children.length > 0 && (
                  <details className={styles.categoryChildren} open>
                    <summary className={styles.categoryChildrenSummary}>
                      <span>زیرمجموعه‌های {category.name}</span>
                      <span className={styles.categoryChildrenCount}>
                        {toPersianDigits(children.length)} زیرمجموعه
                        <span className={styles.categoryChildrenChevron} aria-hidden="true">⌄</span>
                      </span>
                    </summary>
                    <ul className={styles.categoryChildrenList}>
                      {children.map((child) => (
                        <li key={child.id}>
                          <Link href={`/categories/${child.slug}`} className={styles.categoryChildLink}>
                            <span>{child.name}</span>
                            <span className={styles.categoryChildCount}>{toPersianDigits(child._count?.products ?? 0)} کالا</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      ) : <p role="status" style={{ marginBlockStart: "var(--space-6)" }}>در حال حاضر دسته‌بندی فعالی برای نمایش وجود ندارد.</p>}
    </>
  );
}
