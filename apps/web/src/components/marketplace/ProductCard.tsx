"use client";

import Link from "next/link";
import type { DemoProduct } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { useDemoStore } from "@/lib/state/demo-store";
import { StatusBadge } from "@/components/ui/Feedback";
import { ProductSpecimen } from "./ProductSpecimen";
import styles from "./marketplace.module.css";

const STOCK_LABELS = { in_stock: "موجود", low_stock: "موجودی کم", out_of_stock: "ناموجود" } as const;

export function ProductCard({ product }: { product: DemoProduct }) {
  const { favorites, compare, toggleFavorite, toggleCompare } = useDemoStore();
  const lowestTier = product.wholesaleTiers[product.wholesaleTiers.length - 1] ?? {
    minQuantity: 1,
    unitPrice: product.basePrice,
  };

  return (
    <article className={styles.productCard}>
      <div className={styles.productMedia}>
        <ProductSpecimen
          slug={product.slug}
          categorySlug={product.categorySlug}
          title={product.title}
          caption={product.categoryName}
          code={product.id.toUpperCase()}
          imageSrc={"imageSrc" in product && typeof product.imageSrc === "string" ? product.imageSrc : undefined}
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
          <Link href={`/categories/${product.categorySlug}`} style={{ color: "var(--copper-dark)", fontWeight: 700 }}>
            {product.categoryName}
          </Link>
          <StatusBadge
            status={product.stockState}
            label={
              product.stockState === "in_stock"
                ? STOCK_LABELS.in_stock
                : product.stockState === "low_stock"
                  ? STOCK_LABELS.low_stock
                  : product.stockState === "out_of_stock"
                    ? STOCK_LABELS.out_of_stock
                    : "وضعیت نامشخص"
            }
          />
        </div>
        <h3 className={styles.productTitle}>
          <Link href={`/products/${product.slug}`}>{product.title}</Link>
        </h3>
        <div className={styles.productMeta}>
          <Link href={`/brands/${product.brandSlug}`}>برند: {product.brandName}</Link>
          <span>⭐ {toPersianDigits(product.rating.toFixed(1))}</span>
        </div>
        <div className={styles.productMeta}>
          <span>حداقل سفارش: {toPersianDigits(product.minOrderQuantity)} {product.unit}</span>
        </div>
        <div className={styles.productPrice}>
          <strong style={{ fontSize: "var(--text-base)" }}>
            از {formatToman(lowestTier.unitPrice)}
          </strong>
          <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
            از {toPersianDigits(lowestTier.minQuantity)} {product.unit}
          </span>
        </div>
      </div>
    </article>
  );
}
