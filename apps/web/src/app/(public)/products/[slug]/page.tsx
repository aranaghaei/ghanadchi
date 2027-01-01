import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { API_BASE_URL } from "@/lib/api/client";
import { toPersianDigits } from "@/lib/format/persian";
import { ProductPurchasePanel } from "./_components/ProductPurchasePanel";
import styles from "./product-details-page.module.css";

type ProductDetail = {
  id: string; slug: string; name: string; description: string | null; shortDescription: string | null; baseUnit: string;
  brand: { name: string; slug: string } | null;
  category: { name: string; slug: string } | null;
  images: Array<{ id: string; storageKey: string; altText: string | null }>;
  attributes?: Array<{ name: string; value: string; unit: string | null }>;
  offer: { id: string; unitPrice: string | null; currency: string; minimumQuantity: string; maximumQuantity: string | null; quantityStep: string; availableQuantity: string; store: { id: string; name: string; slug: string }; priceTiers?: Array<{ minimumQuantity: string; maximumQuantity: string | null; unitPrice: string }> } | null;
};

async function getProduct(slug: string): Promise<ProductDetail | null> {
  const res = await fetch(`${API_BASE_URL}/catalog/products/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("failed");
  return (await res.json()) as ProductDetail;
}

export async function generateMetadata(props: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProduct(slug).catch(() => null);
  return { title: product?.name ?? "جزئیات محصول" };
}

export default function ProductDetailsPage(props: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<div style={{ maxWidth: "var(--container-max)", marginInline: "auto", padding: "var(--space-6) var(--space-4)" }}>در حال بارگذاری محصول...</div>}>
      <ProductDetailsContent params={props.params} />
    </Suspense>
  );
}

async function ProductDetailsContent({ params }: { params: PageProps<"/products/[slug]">["params"] }) {
  const { slug } = await params;
  const product = await getProduct(slug).catch(() => null);
  if (!product) notFound();

  return (
    <div className={styles.page} style={{ maxWidth: "var(--container-max)", marginInline: "auto", paddingInline: "var(--space-4)" }}>
      <div className={styles.breadcrumbRow}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "محصولات", href: "/products" }, ...(product.category ? [{ label: product.category.name, href: `/categories/${product.category.slug}` }] : []), { label: product.name }]} />
      </div>

      <div className={styles.mainGrid}>
        <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", minHeight: 280, background: "var(--surface-muted)", display: "grid", placeItems: "center", color: "var(--foreground-muted)" }}>
          {product.images[0] ? <span>تصویر محصول (شناسه: {product.images[0].id.slice(0, 8)})</span> : <span>بدون تصویر</span>}
        </div>

        <div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center", fontSize: "var(--text-sm)", color: "var(--foreground-muted)" }}>
            {product.category && <Link href={`/categories/${product.category.slug}`}>{product.category.name}</Link>}
            {product.brand && <span>برند: {product.brand.name}</span>}
          </div>
          <h1 style={{ marginBlockStart: "var(--space-3)", fontSize: "var(--text-2xl)" }}>{product.name}</h1>
          <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>{product.shortDescription ?? product.description ?? "توضیحاتی برای این محصول ثبت نشده است."}</p>
          {product.offer && <p style={{ marginBlockStart: "var(--space-2)", fontSize: "var(--text-sm)" }}>فروشنده: <strong>{product.offer.store.name}</strong> • واحد: {product.baseUnit} • موجودی قابل تخصیص: {toPersianDigits(Number(product.offer.availableQuantity))}</p>}
          <div style={{ marginBlockStart: "var(--space-5)" }}>
            <ProductPurchasePanel product={{ name: product.name, baseUnit: product.baseUnit, offer: product.offer }} />
          </div>
          {product.attributes && product.attributes.length > 0 && (
            <div style={{ marginBlockStart: "var(--space-5)" }}>
              <h2 style={{ fontSize: "var(--text-lg)", marginBlockEnd: "var(--space-2)" }}>مشخصات فنی</h2>
              <dl style={{ display: "grid", gap: "0.4rem" }}>
                {product.attributes.map((attr, index) => (
                  <div key={index} style={{ display: "flex", justifyContent: "space-between", gap: "1rem", borderBottom: "1px solid var(--border)", paddingBlock: "0.35rem" }}>
                    <dt>{attr.name}</dt>
                    <dd style={{ fontWeight: 700 }}>{attr.value}{attr.unit ? ` ${attr.unit}` : ""}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
