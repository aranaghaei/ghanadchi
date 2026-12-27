import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { StatTile } from "@/components/ui/Surface";
import { DEMO_CATEGORIES, DEMO_PRODUCTS, demoCatalogSlugs, findCategory } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import { CategoryProducts } from "./_components/CategoryProducts";
import styles from "../../public-pages.module.css";

export function generateStaticParams() {
  return demoCatalogSlugs().categories.map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  return { title: findCategory(slug)?.title ?? "دسته کالا" };
}

export default function CategoryDetailsPage(props: PageProps<"/categories/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className={styles.pageWrap} aria-busy="true" aria-live="polite">
          <section className={styles.detailHero}>در حال بارگذاری دسته‌بندی...</section>
        </div>
      }
    >
      <CategoryDetails params={props.params} />
    </Suspense>
  );
}

async function CategoryDetails({
  params,
}: {
  params: PageProps<"/categories/[slug]">["params"];
}) {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) notFound();

  const count = DEMO_PRODUCTS.filter((item) => item.categorySlug === category.slug).length;
  const suppliers = new Set(DEMO_PRODUCTS.filter((item) => item.categorySlug === category.slug).map((item) => item.supplierName));

  return (
    <div className={styles.pageWrap}>
      <Breadcrumbs
        items={[
          { label: "خانه", href: "/" },
          { label: "دسته‌بندی کالاها", href: "/categories" },
          { label: category.title },
        ]}
      />
      <section className={styles.detailHero} style={{ marginBlockStart: "var(--space-4)" }}>
        <span aria-hidden="true" style={{ fontSize: "2.5rem" }}>{category.icon}</span>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", marginBlockStart: "var(--space-3)" }}>
          <Badge tone="brand">{toPersianDigits(category.productCount)} کالا در کاتالوگ کامل</Badge>
          <Badge tone="neutral">داده نمایشی</Badge>
        </div>
        <h1 style={{ marginBlockStart: "var(--space-3)", fontSize: "var(--text-2xl)" }}>{category.title}</h1>
        <p style={{ marginBlockStart: "var(--space-2)", maxWidth: "42rem", color: "var(--foreground-muted)" }}>
          {category.description}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBlockStart: "var(--space-4)" }}>
          {category.subcategories.map((sub) => (
            <Badge key={sub} tone="neutral">{sub}</Badge>
          ))}
        </div>
        <div className={styles.statRow}>
          <StatTile label="نمونه کالاهای این دسته" value={toPersianDigits(count)} />
          <StatTile label="تأمین‌کنندگان نمونه" value={toPersianDigits(suppliers.size)} />
        </div>
        <div style={{ marginBlockStart: "var(--space-5)", display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <Link href="/advanced-search" className={buttonClasses("primary", "sm")}>جست‌وجوی پیشرفته</Link>
          <Link href="/compare" className={buttonClasses("secondary", "sm")}>مقایسه کالاها</Link>
        </div>
      </section>

      <section style={{ marginBlockStart: "var(--space-8)" }}>
        <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-2)" }}>محصولات این دسته</h2>
        <CategoryProducts category={category} />
      </section>

      <section style={{ marginBlockStart: "var(--space-10)" }}>
        <h2 style={{ fontSize: "var(--text-lg)", marginBlockEnd: "var(--space-4)" }}>سایر دسته‌بندی‌ها</h2>
        <div className={styles.chips}>
          {DEMO_CATEGORIES.filter((item) => item.slug !== category.slug).map((item) => (
            <Link key={item.slug} href={`/categories/${item.slug}`} className={styles.chip}>
              {item.icon} {item.title}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
