import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { ProductGallery } from "@/components/marketplace/ProductGallery";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, SectionHeading } from "@/components/ui/Surface";
import { DEMO_PRODUCTS, demoCatalogSlugs, findProduct } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import { ProductPurchasePanel } from "./_components/ProductPurchasePanel";
import { ProductDetailTabs } from "./_components/ProductDetailTabs";
import styles from "./product-details-page.module.css";

export function generateStaticParams() {
  return demoCatalogSlugs().products.map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = findProduct(slug);
  return { title: product?.title ?? "جزئیات کالا" };
}

type DemoProductDetails = NonNullable<ReturnType<typeof findProduct>> & {
  rating: number;
  reviewCount: number;
  description: string;
};

function ProductDetailsSkeleton() {
  return (
    <div
      className={styles.page}
      style={{ maxWidth: "var(--container-max)", marginInline: "auto", paddingInline: "var(--space-4)" }}
      aria-busy="true"
      aria-label="در حال بارگذاری صفحه کالا"
    >
      <div className={styles.breadcrumbRow}>
        <div className={styles.skeletonLine} style={{ width: "min(24rem, 100%)" }} />
      </div>
      <div className={styles.mainGrid}>
        <div className={styles.skeletonMedia} />
        <div className={styles.skeletonPanel}>
          <div className={styles.skeletonLine} style={{ width: "8rem" }} />
          <div className={styles.skeletonLine} style={{ width: "min(28rem, 100%)", height: "1.4rem" }} />
          <div className={styles.skeletonLine} style={{ width: "100%" }} />
          <div className={styles.skeletonLine} style={{ width: "88%" }} />
          <div className={styles.skeletonLine} style={{ width: "100%", height: "10rem", marginBlockStart: "var(--space-4)" }} />
        </div>
      </div>
    </div>
  );
}

async function ProductDetailsContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // This page renders curated mock-catalog entries, whose presentation-only
  // fields are intentionally not part of the production API Product contract.
  const product = findProduct(slug) as DemoProductDetails | undefined;
  if (!product) notFound();

  const related = DEMO_PRODUCTS.filter(
    (item) => item.categorySlug === product.categorySlug && item.slug !== product.slug,
  ).slice(0, 4);

  return (
    <div
      className={styles.page}
      style={{ maxWidth: "var(--container-max)", marginInline: "auto", paddingInline: "var(--space-4)" }}
    >
      <div className={styles.breadcrumbRow}>
        <Breadcrumbs
          items={[
            { label: "خانه", href: "/" },
            { label: "محصولات", href: "/products" },
            { label: product.categoryName, href: `/categories/${product.categorySlug}` },
            { label: product.title },
          ]}
        />
        <DemoNotice />
      </div>

      <div className={styles.mainGrid}>
        <ProductGallery product={product} />

        <div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
            <Link href={`/categories/${product.categorySlug}`}>
              <Badge tone="brand">{product.categoryName}</Badge>
            </Link>
            <Badge tone="neutral">برند: {product.brandName}</Badge>
            <Badge tone="neutral">⭐ {toPersianDigits(product.rating.toFixed(1))} ({toPersianDigits(product.reviewCount)} نظر)</Badge>
          </div>
          <h1 style={{ marginBlockStart: "var(--space-3)", fontSize: "var(--text-2xl)" }}>{product.title}</h1>
          <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>{product.description}</p>
          <div style={{ marginBlockStart: "var(--space-5)" }}>
            <ProductPurchasePanel product={product} />
          </div>
        </div>
      </div>

      <ProductDetailTabs product={product} />

      {related.length > 0 && (
        <section>
          <SectionHeading
            eyebrow="کالاهای مرتبط"
            title="سایر محصولات این دسته"
            action={<Link href={`/categories/${product.categorySlug}`} style={{ color: "var(--brand)", fontWeight: 700 }}>همه کالاهای دسته ←</Link>}
          />
          <div className={styles.relatedGrid}>
            {related.map((item) => <ProductCard key={item.slug} product={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ProductDetailsPage(props: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<ProductDetailsSkeleton />}>
      <ProductDetailsContent params={props.params} />
    </Suspense>
  );
}
