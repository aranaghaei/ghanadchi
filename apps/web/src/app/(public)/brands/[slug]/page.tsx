import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { getServerBrand, getServerBrands, NotFoundError, type PublicBrand, type ProductListResponse } from "@/lib/api/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

type BrandDetail = { brand: Omit<PublicBrand, "productCount">; products: ProductListResponse };

export async function generateMetadata(props: PageProps<"/brands/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  try {
    const data = await getServerBrand(slug);
    return { title: data.brand.name };
  } catch {
    return { title: "برند" };
  }
}

export default async function BrandDetailsPage(props: PageProps<"/brands/[slug]">) {
  const { slug } = await props.params;
  let data: BrandDetail;
  try {
    data = await getServerBrand(slug, 1, 24);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const { brand, products } = data;
  let otherBrands: PublicBrand[] = [];
  try { otherBrands = (await getServerBrands()).filter((item) => item.slug !== brand.slug); } catch { /* optional */ }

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
          <Badge tone="brand">{toPersianDigits(products.total)} کالای فعال</Badge>
          {brand.website && (
            <a href={brand.website} target="_blank" rel="noopener noreferrer"><Badge tone="neutral">وب‌سایت برند</Badge></a>
          )}
        </div>
      </section>

      <section style={{ marginBlockStart: "var(--space-8)" }}>
        <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-5)" }}>محصولات این برند</h2>
        {products.items.length > 0 ? (
          <div className={styles.cardGrid}>
            {products.items.map((product) => <ProductCard key={product.slug} product={product} />)}
          </div>
        ) : (
          <div className={styles.infoPanel}>کالای فعالی برای این برند در حال حاضر عرضه نشده است.</div>
        )}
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
