"use client";

import { useMemo, useState } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { EmptyState } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Form";
import type { DemoCategory } from "@/lib/mock/catalog";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../../../public-pages.module.css";

export function CategoryProducts({ category }: { category: DemoCategory }) {
  const [subcategory, setSubcategory] = useState("all");
  const [query, setQuery] = useState("");
  const productsInCategory = DEMO_PRODUCTS.filter((item) => item.categorySlug === category.slug);

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const subKeyword = subcategory === "all" ? "" : subcategory.split(" ")[0];
    return productsInCategory.filter((item) => {
      const haystack = `${item.title} ${item.brandName} ${item.supplierName} ${item.tags.join(" ")}`.toLowerCase();
      if (subKeyword && !haystack.includes(subKeyword)) return false;
      if (!normalized) return true;
      return haystack.includes(normalized);
    });
  }, [subcategory, query, productsInCategory]);

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.toolbarFields}>
          <label htmlFor="category-search" style={{ fontSize: "var(--text-xs)", fontWeight: 700 }}>
            جست‌وجو در این دسته:
          </label>
          <Input
            id="category-search"
            type="search"
            placeholder="نام کالا یا برند..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            style={{ minWidth: "min(14rem, 100%)" }}
          />
        </div>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          {toPersianDigits(visible.length)} کالای نمایشی
        </span>
      </div>

      <div className={styles.chips} aria-label="زیرگروه‌های پیشنهادی">
        <button
          type="button"
          className={[styles.chip, subcategory === "all" ? styles.chipActive : ""].join(" ")}
          onClick={() => setSubcategory("all")}
        >
          همه زیرگروه‌ها
        </button>
        {category.subcategories.map((item) => (
          <button
            key={item}
            type="button"
            className={[styles.chip, subcategory === item ? styles.chipActive : ""].join(" ")}
            onClick={() => setSubcategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="کالایی برای این زیرگروه ثبت نشده است"
          description="داده‌های نمایشی این دسته محدود است؛ فیلتر را تغییر دهید یا به کاتالوگ کلی مراجعه کنید."
        />
      ) : (
        <div className={styles.cardGrid}>
          {visible.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div>
      )}
    </div>
  );
}
