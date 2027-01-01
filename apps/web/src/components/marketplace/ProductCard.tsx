"use client";

import Link from "next/link";
import { toToman, unitLabel, type PublicProduct } from "@/lib/api/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { useDemoStore } from "@/lib/state/demo-store";
import { StatusBadge } from "@/components/ui/Feedback";
import { ProductSpecimen } from "./ProductSpecimen";
import styles from "./marketplace.module.css";

function stockState(product: PublicProduct): "in_stock" | "low_stock" | "out_of_stock" {
  const available = Number(product.offer.availableQuantity);
  const min = Number(product.offer.minimumQuantity) || 1;
  if (available <= 0) return "out_of_stock";
  if (available < min * 2) return "low_stock";
  return "in_stock";
}

export function ProductCard({ product }: { product: PublicProduct }) {
  const { favorites, compare, toggleFavorite, toggleCompare } = useDemoStore();
  const tiers = [...product.offer.priceTiers].sort((a, b) => Number(a.minimumQuantity) - Number(b.minimumQuantity));
  const lowestTier = tiers[tiers.length - 1];
  const basePrice = toToman(product.offer.unitPrice);
  const lowestPrice = lowestTier ? toToman(lowestTier.unitPrice) : basePrice;
  const lowestMin = lowestTier ? Number(lowestTier.minimumQuantity) : Number(product.offer.minimumQuantity);
  const state = stockState(product);
  const categoryName = product.category?.name ?? "بدون دسته‌بندی";
  const categorySlug = product.category?.slug;

  return (
    <article className={styles.productCard}>
      <div className={styles.productMedia}>
        <ProductSpecimen
          slug={product.slug}
          categorySlug={categorySlug}
          title={product.name}
          caption={categoryName}
          code={product.id.slice(0, 8).toUpperCase()}
          sizes="(max-width: 47.99rem) 100vw, (max-width: 75rem) 50vw, 25vw"
        />
        <div className={styles.productActions}>
          <button
            type="button"
            className={[styles.iconAction, favorites.includes(product.slug) ? styles.iconActionActive : ""].join(" ")}
            onClick={() => toggleFavorite(product.slug)}
            aria-label={favorites.includes(product.slug) ? "حذف از علاقه‌مندی" : "افزودن به علاقه‌مندی"}
            aria-pressed={favorites.includes(product.slug)}
            title="علاقه‌مندی"
          >
            {favorites.includes(product.slug) ? "♥" : "♡"}
          </button>
          <button
            type="button"
            className={[styles.iconAction, compare.includes(product.slug) ? styles.iconActionActive : ""].join(" ")}
            onClick={() => toggleCompare(product.slug)}
            aria-label={compare.includes(product.slug) ? "حذف از مقایسه" : "افزودن به مقایسه"}
            aria-pressed={compare.includes(product.slug)}
            title="مقایسه"
          >
            ⇄
          </button>
        </div>
      </div>
      <div className={styles.productBody}>
        <div className={styles.productMeta}>
          {categorySlug ? (
            <Link href={`/categories/${categorySlug}`} style={{ color: "var(--copper-dark)", fontWeight: 700 }}>{categoryName}</Link>
          ) : <span>{categoryName}</span>}
          <StatusBadge
            status={state}
            label={state === "in_stock" ? "موجود" : state === "low_stock" ? "موجودی کم" : "ناموجود"}
          />
        </div>
        <h3 className={styles.productTitle}>
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </h3>
        <div className={styles.productMeta}>
          {product.brand ? <Link href={`/brands/${product.brand.slug}`}>برند: {product.brand.name}</Link> : <span>بدون برند</span>}
          <span>{product.offer.store.name}</span>
        </div>
        <div className={styles.productMeta}>
          <span>حداقل سفارش: {toPersianDigits(Number(product.offer.minimumQuantity))} {unitLabel(product.baseUnit)}</span>
        </div>
        <div className={styles.productPrice}>
          <strong style={{ fontSize: "var(--text-base)" }}>
            {product.offer.unitPrice ? `از ${formatToman(lowestPrice)}` : "استعلام قیمت"}
          </strong>
          {lowestTier && (
            <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
              از {toPersianDigits(lowestMin)} {unitLabel(product.baseUnit)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
