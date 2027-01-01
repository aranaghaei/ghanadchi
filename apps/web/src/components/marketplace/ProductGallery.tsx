"use client";

import { useState } from "react";
import { ProductSpecimen } from "./ProductSpecimen";
import styles from "./marketplace.module.css";

/** Product gallery with selectable specimen views; accepts optional photography slots. */
export function ProductGallery({
  product,
}: {
  product: { slug: string; title: string; categorySlug?: string; code?: string; images?: Array<{ url: string; alt?: string | null }> };
}) {
  const labels = product.images && product.images.length > 0 ? product.images.map((_, index) => `نمای ${index + 1}`) : ["نمای کالا", "بسته‌بندی"];
  const [active, setActive] = useState(0);

  return (
    <div className={styles.gallery}>
      <div className={styles.galleryMain}>
        <ProductSpecimen
          slug={product.slug}
          categorySlug={product.categorySlug}
          title={product.title}
          caption={labels[active] ?? "نمای کالا"}
          code={`${product.code ?? product.slug.toUpperCase()} · ${String(active + 1).padStart(2, "0")}`}
          imageSrc={product.images?.[active]?.url}
          sizes="(max-width: 64rem) 100vw, 45vw"
        />
      </div>
      <div className={styles.galleryThumbs} role="tablist" aria-label="نماهای کالا">
        {labels.map((label, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={active === index}
            className={[styles.galleryThumb, active === index ? styles.galleryThumbActive : ""].filter(Boolean).join(" ")}
            onClick={() => setActive(index)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
