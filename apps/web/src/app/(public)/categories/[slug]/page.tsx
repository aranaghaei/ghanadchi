import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { StatTile } from "@/components/ui/Surface";
import { getServerCategories, getServerCategory, getServerProducts, NotFoundError, type PublicCategory } from "@/lib/api/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import { CategoryProducts } from "./_components/CategoryProducts";
import styles from "../../public-pages.module.css";

export async function generateMetadata(props: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  try {
    return { title: (await getServerCategory(slug)).name };
  } catch {
    return { title: "دسته کالا" };
  }
}

export default async function CategoryDetailsPage(props: PageProps<"/categories/[slug]">) {
  const { slug } = await props.params;
  let category: PublicCategory;
  try {
    category = await getServerCategory(slug);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const [productsRes, categoriesRes] = await Promise.allSettled([getServerProducts({ categorySlug: slug, pageSize: 12 }), getServerCategories()]);
  const total = productsRes.status === "fulfilled" ? productsRes.value.total : 0;
  const suppliersCount = productsRes.status === "fulfilled"
    ? new Set(productsRes.value.items.map((item) => item.offer.store.id)).size
    : 0;
  const otherCategories = categoriesRes.status === "fulfilled" ? categoriesRes.value.filter((item) => item.slug !== category.slug) : [];

  return (
    <div className={styles.pageWrap}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "دسته‌بندی کالاها", href: "/categories" }, { label: category.name }]} />
      <section className={styles.detailHero} style={{ marginBlockStart: "var(--space-4)" }}>
        <span aria-hidden="true" style={{ fontSize: "2.5rem" }}>{category.iconKey ?? "◆"}</span>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", marginBlockStart: "var(--space-3)" }}>
          <Badge tone="brand">{toPersianDigits(total)} کالای فعال</Badge>
        </div>
        <h1 style={{ marginBlockStart: "var(--space-3)", fontSize: "var(--text-2xl)" }}>{category.name}</h1>
        {category.description && (
          <p style={{ marginBlockStart: "var(--space-2)", maxWidth: "42rem", color: "var(--foreground-muted)" }}>{category.description}</p>
        )}
        <div className={styles.statRow}>
          <StatTile label="کالاهای فعال این دسته" value={toPersianDigits(total)} />
          <StatTile label="تأمین‌کنندگان در صفحه اول" value={toPersianDigits(suppliersCount)} />
        </div>
        <div style={{ marginBlockStart: "var(--space-5)", display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <Link href={`/advanced-search?categorySlug=${encodeURIComponent(category.slug)}`} className={buttonClasses("primary", "sm")}>جست‌وجوی پیشرفته</Link>
          <Link href="/compare" className={buttonClasses("secondary", "sm")}>مقایسه کالاها</Link>
        </div>
      </section>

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
