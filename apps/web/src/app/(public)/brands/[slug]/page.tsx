import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import type { PublicBrand, ProductListResponse } from "@/lib/api/catalog";
import { getServerBrands, getServerProducts } from "@/lib/api/catalog-server";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

export async function generateMetadata(props: PageProps<"/brands/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  try {
    const brand = (await getServerBrands()).find((item) => item.slug === slug);
    return { title: brand?.name ?? "برند" };
  } catch {
    return { title: "برند" };
  }
}

async function BrandProducts({ slug }: { slug: string }) {
  let products: ProductListResponse | null = null;
  try {
    products = await getServerProducts({ brandSlug: slug, pageSize: 24 });
  } catch {
    return <div className={styles.infoPanel}>دریافت کالاهای این برند ناموفق بود.</div>;
  }
  if (products.items.length === 0) {
    return <div className={styles.infoPanel}>کالای فعالی برای این برند در حال حاضر عرضه نشده است.</div>;
  }
  return (
    <>
      <Badge tone="brand">{toPersianDigits(products.total)} کالای فعال</Badge>
      <div className={styles.cardGrid} style={{ marginBlockStart: "var(--space-4)" }}>
        {products.items.map((product) => <ProductCard key={product.slug} product={product} />)}
      </div>
    </>
  );
}

export default function BrandDetailsPage(props: PageProps<"/brands/[slug]">) {
  return (
    <Suspense fallback={<div className={styles.pageWrap}><div className={styles.infoPanel}>در حال بارگذاری برند...</div></div>}>
      <BrandDetailsContent params={props.params} />
    </Suspense>
  );
}

async function BrandDetailsContent({ params }: { params: PageProps<"/brands/[slug]">["params"] }) {
  const { slug } = await params;
  let brands: PublicBrand[];
  try {
    brands = await getServerBrands();
  } catch {
    throw new Error("دریافت اطلاعات برند ناموفق بود.");
  }
  const brand = brands.find((item) => item.slug === slug);
  if (!brand) notFound();
  const otherBrands = brands.filter((item) => item.slug !== brand.slug);

  return (
    <div className={styles.pageWrap}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "برندها", href: "/brands" }, { label: brand.name }]} />
      <section className={styles.detailHero} style={{ marginBlockStart: "var(--space-4)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span aria-hidden="true" style={{ fontSize: "2.4rem" }}>◆</span>
          <div>
            <h1 style={{ fontSize: "var(--text-2xl)" }}>{brand.name}</h1>
            {brand.originCountry && <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-sm)" }}>منشأ: {brand.originCountry}</p>}
          </div>
        </div>
        {brand.description && (
          <p style={{ marginBlockStart: "var(--space-4)", maxWidth: "44rem", color: "var(--foreground-muted)" }}>{brand.description}</p>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBlockStart: "var(--space-4)" }}>
          {brand.website && (
            <a href={brand.website} target="_blank" rel="noopener noreferrer"><Badge tone="neutral">وب‌سایت برند</Badge></a>
          )}
        </div>
      </section>

      <section style={{ marginBlockStart: "var(--space-8)" }}>
        <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-5)" }}>محصولات این برند</h2>
        <Suspense fallback={<div className={styles.infoPanel}>در حال دریافت کالاهای این برند…</div>}>
          <BrandProducts slug={brand.slug} />
        </Suspense>
      </section>

      {otherBrands.length > 0 && (
        <section style={{ marginBlockStart: "var(--space-10)" }}>
          <h2 style={{ fontSize: "var(--text-lg)", marginBlockEnd: "var(--space-4)" }}>برندهای دیگر</h2>
          <div className={styles.chips}>
            {otherBrands.map((item) => (
              <Link key={item.slug} href={`/brands/${item.slug}`} className={styles.chip}>
                {item.name}{item.originCountry ? ` · ${item.originCountry}` : ""}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
