"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Badge, EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { Tabs } from "@/components/ui/Navigation";
import { fetchSearch, toToman, unitLabel, type SearchResponse } from "@/lib/api/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../search-results-page.module.css";

const SUGGESTIONS = ["شکلات", "خامه", "آرد", "رنگ خوراکی", "خمیرمایه", "بسته‌بندی"];

export function SearchResultsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [submitted, setSubmitted] = useState(urlQuery);
  const [scope, setScope] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(urlQuery);
    setSubmitted(urlQuery);
    setPage(1);
  }, [urlQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchSearch({ q: submitted.trim(), page, pageSize: 12 });
        if (active) setData(result);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "جست‌وجو ناموفق بود.");
      } finally {
        if (active) setLoading(false);
      }
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [submitted, page]);

  const products = data?.products.items ?? [];
  const categories = data?.categories ?? [];
  const brands = data?.brands ?? [];
  const suppliers = data?.suppliers ?? [];
  const productsTotal = data?.products.total ?? 0;
  const total = productsTotal + categories.length + brands.length + suppliers.length;
  const totalPages = Math.max(1, Math.ceil(productsTotal / (data?.products.pageSize ?? 12)));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = query.trim();
    setSubmitted(clean);
    setPage(1);
    router.replace(`/search?q=${encodeURIComponent(clean)}`);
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
          <button key={item} type="button" className={styles.suggestion} onClick={() => { setQuery(item); setSubmitted(item); setPage(1); router.replace(`/search?q=${encodeURIComponent(item)}`); }}>
            {item}
          </button>
        ))}
      </div>

      {error && <div style={{ marginBlockStart: "var(--space-4)" }}><Alert tone="danger">{error}</Alert></div>}
      {loading && !data && <div style={{ marginBlockStart: "var(--space-6)" }}><Skeleton lines={6} /></div>}

      {data && (
        <>
          <div style={{ marginBlockStart: "var(--space-6)" }}>
            <Tabs
              tabs={[
                { id: "all", label: `همه` },
                { id: "products", label: `کالاها (${toPersianDigits(productsTotal)})` },
                { id: "categories", label: `دسته‌ها (${toPersianDigits(categories.length)})` },
                { id: "brands", label: `برندها (${toPersianDigits(brands.length)})` },
                { id: "suppliers", label: `تأمین‌کنندگان (${toPersianDigits(suppliers.length)})` },
              ]}
              active={scope}
              onChange={setScope}
            />
          </div>

          {total === 0 && !loading ? (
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
                products.map((product) => (
                  <article key={product.slug} className={styles.resultItem}>
                    <div className={styles.resultThumb} aria-hidden="true">◆</div>
                    <div>
                      <Badge tone="brand">کالا</Badge>
                      <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                        <Link href={`/products/${product.slug}`}>{product.name}</Link>
                      </h2>
                      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                        {product.category?.name ?? "بدون دسته"} · {product.brand?.name ?? "بدون برند"} · {product.offer.store.name} · حداقل سفارش {toPersianDigits(Number(product.offer.minimumQuantity))} {unitLabel(product.baseUnit)}
                      </p>
                      <strong style={{ display: "block", marginBlockStart: "var(--space-2)" }}>
                        {product.offer.unitPrice ? formatToman(toToman(product.offer.unitPrice)) : "استعلام قیمت"}
                      </strong>
                    </div>
                  </article>
                ))}
              {(scope === "all" || scope === "categories") &&
                categories.map((category) => (
                  <article key={category.slug} className={styles.resultItem}>
                    <div className={styles.resultThumb} aria-hidden="true">{category.iconKey ?? "◆"}</div>
                    <div>
                      <Badge tone="info">{category.parent ? "زیرمجموعه" : "دسته"}</Badge>
                      <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                        <Link href={`/categories/${category.slug}`}>{category.name}</Link>
                      </h2>
                      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                        {category.parent ? `در ${category.parent.name} · ` : ""}{category.description}
                      </p>
                    </div>
                  </article>
                ))}
              {(scope === "all" || scope === "brands") &&
                brands.map((brand) => (
                  <article key={brand.slug} className={styles.resultItem}>
                    <div className={styles.resultThumb} aria-hidden="true">◆</div>
                    <div>
                      <Badge tone="neutral">برند</Badge>
                      <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                        <Link href={`/brands/${brand.slug}`}>{brand.name}</Link>
                      </h2>
                      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                        {brand.originCountry ? `منشأ: ${brand.originCountry} · ` : ""}{toPersianDigits(brand.productCount)} کالای فعال
                      </p>
                    </div>
                  </article>
                ))}
              {(scope === "all" || scope === "suppliers") &&
                suppliers.map((supplier) => (
                  <article key={supplier.slug} className={styles.resultItem}>
                    <div className={styles.resultThumb} aria-hidden="true">🏪</div>
                    <div>
                      <Badge tone="success">تأمین‌کننده</Badge>
                      <h2 style={{ fontSize: "var(--text-base)", marginBlockStart: "var(--space-1)" }}>
                        <Link href={`/suppliers/${supplier.slug}`}>{supplier.name}</Link>
                      </h2>
                      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                        {supplier.city ? `${supplier.city} · ` : ""}{supplier.businessType}
                      </p>
                    </div>
                  </article>
                ))}
            </div>
          )}

          {productsTotal > 0 && totalPages > 1 && (
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", justifyContent: "center", marginBlockStart: "var(--space-5)" }}>
              <Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>قبل</Button>
              <span style={{ fontSize: "var(--text-sm)" }}>صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}</span>
              <Button size="sm" variant="secondary" disabled={page >= totalPages || loading} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>بعد</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
