import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DEMO_BRANDS, DEMO_PRODUCTS, demoCatalogSlugs, findBrand } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

export function generateStaticParams() {
  return demoCatalogSlugs().brands.map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/brands/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  return { title: findBrand(slug)?.title ?? "برند" };
}

async function BrandDetailsContent({ params }: { params: PageProps<"/brands/[slug]">["params"] }) {
  const { slug } = await params;
  const brand = findBrand(slug);
  if (!brand) notFound();
  const products = DEMO_PRODUCTS.filter((item) => item.brandSlug === brand.slug);

  return (
    <div className={styles.pageWrap}>
      <Breadcrumbs
        items={[
          { label: "خانه", href: "/" },
          { label: "برندها", href: "/brands" },
          { label: brand.title },
        ]}
      />
      <section className={styles.detailHero} style={{ marginBlockStart: "var(--space-4)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span aria-hidden="true" style={{ fontSize: "2.4rem" }}>◆</span>
          <div>
            <h1 style={{ fontSize: "var(--text-2xl)" }}>{brand.title}</h1>
            <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-sm)" }}>
              منشأ: {brand.origin}
            </p>
          </div>
        </div>
        <p style={{ marginBlockStart: "var(--space-4)", maxWidth: "44rem", color: "var(--foreground-muted)" }}>
          {brand.description}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBlockStart: "var(--space-4)" }}>
          <Badge tone="brand">{toPersianDigits(brand.productCount)} کالا در کاتالوگ کامل</Badge>
          <Badge tone="neutral">{toPersianDigits(products.length)} نمونه کالا در پیش‌نمایش</Badge>
        </div>
      </section>

      <section style={{ marginBlockStart: "var(--space-8)" }}>
        <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-5)" }}>محصولات این برند</h2>
        {products.length > 0 ? (
          <div className={styles.cardGrid}>
            {products.map((product) => <ProductCard key={product.slug} product={product} />)}
          </div>
        ) : (
          <div className={styles.infoPanel}>نمونه کالایی برای این برند در پیش‌نمایش ثبت نشده است.</div>
        )}
      </section>

      <section style={{ marginBlockStart: "var(--space-10)" }}>
        <h2 style={{ fontSize: "var(--text-lg)", marginBlockEnd: "var(--space-4)" }}>برندهای دیگر</h2>
        <div className={styles.chips}>
          {DEMO_BRANDS.filter((item) => item.slug !== brand.slug).map((item) => (
            <Link key={item.slug} href={`/brands/${item.slug}`} className={styles.chip}>
              {item.title} · {item.origin}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function BrandDetailsPage(props: PageProps<"/brands/[slug]">) {
  return (
    <Suspense fallback={<div className={styles.pageWrap} aria-busy="true">در حال بارگذاری برند...</div>}>
      <BrandDetailsContent params={props.params} />
    </Suspense>
  );
}
