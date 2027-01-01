import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { StatTile } from "@/components/ui/Surface";
import { NotFoundError, type PublicCategory } from "@/lib/api/catalog";
import { getServerCategories, getServerCategory, getServerProducts } from "@/lib/api/catalog-server";
import { toPersianDigits } from "@/lib/format/persian";
import { CategoryProducts } from "./_components/CategoryProducts";
import styles from "../../public-pages.module.css";

export async function generateMetadata(props: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  try {
    // Category lookups are cached with a cache tag, so metadata does not block navigation.
    return { title: (await getServerCategory(slug)).name };
  } catch {
    return { title: "دسته کالا" };
  }
}

async function CategoryProductStats({ slug }: { slug: string }) {
  let total = 0;
  let suppliersCount = 0;
  try {
    const data = await getServerProducts({ categorySlug: slug, pageSize: 12 });
    total = data.total;
    suppliersCount = new Set(data.items.map((item) => item.offer.store.id)).size;
  } catch {
    return <div className={styles.infoPanel}>دریافت آمار کالاهای این دسته ناموفق بود.</div>;
  }
  return (
    <>
      <Badge tone="brand">{toPersianDigits(total)} کالای فعال</Badge>
      <div className={styles.statRow}>
        <StatTile label="کالاهای فعال این دسته" value={toPersianDigits(total)} />
        <StatTile label="تأمین‌کنندگان در صفحه اول" value={toPersianDigits(suppliersCount)} />
      </div>
    </>
  );
}

export default function CategoryDetailsPage(props: PageProps<"/categories/[slug]">) {
  return (
    <Suspense fallback={<div className={styles.pageWrap}><div className={styles.infoPanel}>در حال بارگذاری دسته‌بندی...</div></div>}>
      <CategoryDetailsContent params={props.params} />
    </Suspense>
  );
}

async function CategoryDetailsContent({ params }: { params: PageProps<"/categories/[slug]">["params"] }) {
  const { slug } = await params;
  let category: PublicCategory;
  try {
    category = await getServerCategory(slug);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const categoriesRes = await Promise.allSettled([getServerCategories()]);
  const children = category.children ?? [];
  const rootSlug = category.parent?.slug ?? category.slug;
  const otherCategories = categoriesRes[0].status === "fulfilled" ? categoriesRes[0].value.filter((item) => item.slug !== rootSlug) : [];
  const breadcrumbs = [
    { label: "خانه", href: "/" },
    { label: "دسته‌بندی کالاها", href: "/categories" },
    ...(category.parent ? [{ label: category.parent.name, href: `/categories/${category.parent.slug}` }] : []),
    { label: category.name },
  ];

  return (
    <div className={styles.pageWrap}>
      <Breadcrumbs items={breadcrumbs} />
      <section className={styles.detailHero} style={{ marginBlockStart: "var(--space-4)" }}>
        <span aria-hidden="true" style={{ fontSize: "2.5rem" }}>{category.iconKey ?? "◆"}</span>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", marginBlockStart: "var(--space-3)" }}>
          {children.length > 0 && <Badge tone="info">{toPersianDigits(children.length)} زیرمجموعه</Badge>}
        </div>
        <h1 style={{ marginBlockStart: "var(--space-3)", fontSize: "var(--text-2xl)" }}>{category.name}</h1>
        {category.description && (
          <p style={{ marginBlockStart: "var(--space-2)", maxWidth: "42rem", color: "var(--foreground-muted)" }}>{category.description}</p>
        )}
        <Suspense fallback={<div className={styles.infoPanel} style={{ marginBlockStart: "var(--space-5)" }}>در حال دریافت آمار کالاهای این دسته…</div>}>
          <CategoryProductStats slug={category.slug} />
        </Suspense>
        <div style={{ marginBlockStart: "var(--space-5)", display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <Link href={`/advanced-search?categorySlug=${encodeURIComponent(category.slug)}`} className={buttonClasses("primary", "sm")}>جست‌وجوی پیشرفته</Link>
          <Link href="/compare" className={buttonClasses("secondary", "sm")}>مقایسه کالاها</Link>
        </div>
      </section>

      {children.length > 0 && (
        <section style={{ marginBlockStart: "var(--space-8)" }} aria-labelledby="subcategories-title">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: "0.5rem" }}>
            <h2 id="subcategories-title" style={{ fontSize: "var(--text-xl)" }}>زیرمجموعه‌های {category.name}</h2>
            <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
              {toPersianDigits(children.length)} زیرمجموعه فعال
            </span>
          </div>
          <div className={styles.subCategoryGrid}>
            {children.map((child) => (
              <Link key={child.id} href={`/categories/${child.slug}`} className={styles.subCategoryCard}>
                <strong>{child.name}</strong>
                <span className={styles.subCategoryMeta}>
                  {toPersianDigits(child._count?.products ?? 0)} کالای فعال
                  {(child._count?.children ?? 0) > 0 ? ` · ${toPersianDigits(child._count?.children ?? 0)} زیرمجموعه` : ""}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section style={{ marginBlockStart: "var(--space-8)" }}>
        <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-2)" }}>محصولات این دسته</h2>
        <CategoryProducts categorySlug={category.slug} categoryName={category.name} />
      </section>

      {otherCategories.length > 0 && (
        <section style={{ marginBlockStart: "var(--space-10)" }}>
          <h2 style={{ fontSize: "var(--text-lg)", marginBlockEnd: "var(--space-4)" }}>سایر دسته‌بندی‌ها</h2>
          <div className={styles.chips}>
            {otherCategories.map((item) => (
              <Link key={item.slug} href={`/categories/${item.slug}`} className={styles.chip}>
                {item.iconKey ?? "◆"} {item.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
