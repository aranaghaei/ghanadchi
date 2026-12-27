"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { ProductSpecimen } from "@/components/marketplace/ProductSpecimen";
import { Badge, EmptyState } from "@/components/ui/Feedback";
import { buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { Tabs } from "@/components/ui/Navigation";
import { DEMO_BRANDS, DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_SUPPLIERS } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../search-results-page.module.css";

const SUGGESTIONS = ["شکلات", "خامه", "قالب", "بسته‌بندی", "وانیل", "آرد"];

export function SearchResultsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState("all");

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const match = (text: string) => !normalized || text.toLowerCase().includes(normalized);
    return {
      products: DEMO_PRODUCTS.filter((p) =>
        match([p.title, p.brandName, p.categoryName, p.supplierName, ...p.tags].join(" ")),
      ),
      categories: DEMO_CATEGORIES.filter((c) => match(`${c.title} ${c.description}`)),
      brands: DEMO_BRANDS.filter((b) => match(`${b.title} ${b.origin} ${b.description}`)),
      suppliers: DEMO_SUPPLIERS.filter((s) => match(`${s.name} ${s.city} ${s.businessType} ${s.description}`)),
    };
  }, [query]);

  const total =
    results.products.length + results.categories.length + results.brands.length + results.suppliers.length;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.replace(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className={styles.page}>
      <form className={styles.searchBox} onSubmit={onSubmit} role="search">
        <label htmlFor="search-page-query" className="sr-only">عبارت جست‌وجو</label>
        <Input
          id="search-page-query"
          type="search"
          placeholder="نام کالا، دسته، برند یا تأمین‌کننده..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" className={buttonClasses("primary")}>جست‌وجو</button>
      </form>

      <div className={styles.suggestions}>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>جست‌وجوهای پرطرفدار:</span>
        {SUGGESTIONS.map((item) => (
          <button key={item} type="button" className={styles.suggestion} onClick={() => setQuery(item)}>
            {item}
          </button>
        ))}
      </div>

      <div style={{ marginBlockStart: "var(--space-6)" }}>
        <Tabs
          tabs={[
            { id: "all", label: `همه (${toPersianDigits(total)})` },
            { id: "products", label: `کالاها (${toPersianDigits(results.products.length)})` },
            { id: "categories", label: `دسته‌ها (${toPersianDigits(results.categories.length)})` },
            { id: "brands", label: `برندها (${toPersianDigits(results.brands.length)})` },
            { id: "suppliers", label: `تأمین‌کنندگان (${toPersianDigits(results.suppliers.length)})` },
          ]}
          active={scope}
          onChange={setScope}
        />
      </div>

      {total === 0 ? (
        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <EmptyState
            title="نتیجه‌ای برای این عبارت یافت نشد"
            description="از جست‌وجوهای پیشنهادی استفاده کنید یا وارد جست‌وجوی پیشرفته شوید."
            action={<Link href="/advanced-search" className={buttonClasses("secondary", "sm")}>جست‌وجوی پیشرفته</Link>}
          />
        </div>
      ) : (
        <div className={styles.resultsGrid}>
          {(scope === "all" || scope === "products") &&
            results.products.map((product) => (
              <article key={product.slug} className={styles.resultItem}>
                <div className={styles.resultThumb}>
                  <ProductSpecimen
                    slug={product.slug}
                    title={product.title}
                    categorySlug={product.categorySlug}
                    compact
                    sizes="4.5rem"
                  />
                </div>
                <div>
                  <Badge tone="brand">کالا</Badge>
                  <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                    <Link href={`/products/${product.slug}`}>{product.title}</Link>
                  </h2>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                    {product.categoryName} · {product.brandName} · حداقل سفارش {toPersianDigits(product.minOrderQuantity)} {product.unit}
                  </p>
                  <strong style={{ display: "block", marginBlockStart: "var(--space-2)" }}>
                    {formatToman(product.basePrice)}
                  </strong>
                </div>
              </article>
            ))}
          {(scope === "all" || scope === "categories") &&
            results.categories.map((category) => (
              <article key={category.slug} className={styles.resultItem}>
                <div className={styles.resultThumb} aria-hidden="true">{category.icon}</div>
                <div>
                  <Badge tone="info">دسته</Badge>
                  <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                    <Link href={`/categories/${category.slug}`}>{category.title}</Link>
                  </h2>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                    {category.description}
                  </p>
                </div>
              </article>
            ))}
          {(scope === "all" || scope === "brands") &&
            results.brands.map((brand) => (
              <article key={brand.slug} className={styles.resultItem}>
                <div className={styles.resultThumb} aria-hidden="true">◆</div>
                <div>
                  <Badge tone="neutral">برند</Badge>
                  <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                    <Link href={`/brands/${brand.slug}`}>{brand.title}</Link>
                  </h2>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                    منشأ: {brand.origin} · {toPersianDigits(brand.productCount)} کالا
                  </p>
                </div>
              </article>
            ))}
          {(scope === "all" || scope === "suppliers") &&
            results.suppliers.map((supplier) => (
              <article key={supplier.slug} className={styles.resultItem}>
                <div className={styles.resultThumb} aria-hidden="true">🏪</div>
                <div>
                  <Badge tone="success">تأمین‌کننده</Badge>
                  <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                    <Link href={`/suppliers/${supplier.slug}`}>{supplier.name}</Link>
                  </h2>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                    {supplier.city} · {supplier.businessType}
                  </p>
                </div>
              </article>
            ))}
        </div>
      )}
    </div>
  );
}
