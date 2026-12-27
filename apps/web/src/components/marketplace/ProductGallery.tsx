"use client";

import { useState } from "react";
import type { DemoProduct } from "@/lib/mock/catalog";
import { ProductSpecimen } from "./ProductSpecimen";
import styles from "./marketplace.module.css";

/** Product gallery with selectable specimen views; accepts optional photography slots. */
export function ProductGallery({ product }: { product: DemoProduct }) {
  const [active, setActive] = useState(0);
  const labels = product.galleryLabels.length > 0 ? product.galleryLabels : ["نمای کالا", "بسته‌بندی"];
  const images = (product as DemoProduct & { images?: string[] }).images;

  return (
    <div className={styles.gallery}>
      <div className={styles.galleryMain}>
        <ProductSpecimen
          slug={product.slug}
          categorySlug={product.categorySlug}
          title={product.title}
          caption={labels[active] ?? "نمای کالا"}
          code={`${product.id.toUpperCase()} · ${String(active + 1).padStart(2, "0")}`}
          imageSrc={images?.[active]}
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
