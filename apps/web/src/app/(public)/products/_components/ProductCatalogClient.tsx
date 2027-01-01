"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Drawer } from "@/components/ui/Overlay";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Input, Select } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { apiRequest, ApiError } from "@/lib/api/client";
import { flattenCategoriesWithDepth, type PublicCategory } from "@/lib/api/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../product-list-page.module.css";

type CatalogItem = { id: string; slug: string; name: string; shortDescription: string | null; baseUnit: string; brand: { name: string; slug: string } | null; category: { name: string; slug: string } | null; offer: { id: string; unitPrice: string | null; minimumQuantity: string; availableQuantity: string; store: { name: string; slug: string } } };
type CatalogResponse = { items: CatalogItem[]; page: number; pageSize: number; total: number };

function rialToToman(v: string | null) { return v ? Number(BigInt(v) / 10n) : null; }

export function ProductCatalogClient({ categories }: { categories: PublicCategory[] }) {
  const searchParams = useSearchParams();
  const flatCategories = flattenCategoriesWithDepth(categories);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? searchParams.get("categorySlug") ?? "");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [data, setData] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true); setError(null);
      try {
        const qs = new URLSearchParams();
        if (query.trim()) qs.set("q", query.trim());
        if (category.trim()) qs.set("categorySlug", category.trim());
        qs.set("page", String(page));
        qs.set("pageSize", "12");
        setData(await apiRequest<CatalogResponse>(`/catalog/products?${qs.toString()}`));
      } catch (e) { setError(e instanceof ApiError ? e.message : "خطا در دریافت محصولات."); }
      finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [query, category, page]);

  const items = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 12)));

  const filterControls = (
    <div className={styles.filters}>
      <div className={styles.filterGroup}>
        <label className={styles.filterTitle} htmlFor="catalog-query">جستجو</label>
        <Input id="catalog-query" type="search" placeholder="نام محصول..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
      </div>
      <div className={styles.filterGroup}>
        <label className={styles.filterTitle} htmlFor="catalog-category">دسته‌بندی</label>
        <Select id="catalog-category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">همه دسته‌ها</option>
          {flatCategories.map((item) => (
            <option key={item.id} value={item.slug}>{item.depth > 0 ? `↳ ${item.name}` : item.name}</option>
          ))}
        </Select>
      </div>
      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>فقط محصولات فعال با پیشنهاد فروش فعال نمایش داده می‌شوند.</p>
    </div>
  );

  return (
    <div className={styles.layout}>
      <div className={styles.desktopFilters}>{filterControls}</div>
      <div>
        <div className={styles.resultsHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <button type="button" className={styles.mobileFilterButton} onClick={() => setFiltersOpen(true)}>فیلتر</button>
            <strong>{toPersianDigits(data?.total ?? 0)} کالا</strong>
          </div>
        </div>

        {error && <Alert tone="danger">{error}</Alert>}
        {loading && <Skeleton lines={8} />}

        {!loading && items.length === 0 ? (
          <div style={{ marginBlockStart: "var(--space-5)" }}>
            <EmptyState title="کالایی یافت نشد" description="فیلترها را تغییر دهید یا عبارت دیگری جستجو کنید." action={<button type="button" onClick={() => { setQuery(""); setCategory(""); setPage(1); }} style={{ color: "var(--brand)", fontWeight: 700 }}>پاک‌سازی فیلتر</button>} />
          </div>
        ) : (
          <>
            <div className={styles.grid} style={{ marginBlockStart: "var(--space-5)" }}>
              {items.map((product) => {
                const price = rialToToman(product.offer.unitPrice);
                return (
                  <article key={product.id} className={styles.card} style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)", padding: "var(--space-4)", background: "var(--surface)" }}>
                    <div style={{ display: "grid", gap: "0.5rem" }}>
                      <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{product.category?.name ?? "بدون دسته"}{product.brand ? ` • ${product.brand.name}` : ""}</span>
                      <h3 style={{ margin: 0 }}><Link href={`/products/${product.slug}`} style={{ color: "inherit", textDecoration: "none" }}>{product.name}</Link></h3>
                      <p style={{ margin: 0, color: "var(--foreground-muted)", fontSize: "var(--text-sm)" }}>{product.shortDescription ?? "بدون توضیح کوتاه."}</p>
                      <div style={{ fontSize: "var(--text-sm)" }}>فروشنده: <strong>{product.offer.store.name}</strong></div>
                      <div style={{ fontWeight: 800, color: "var(--brand)" }}>{price !== null ? formatToman(price) : "استعلام قیمت"} <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>/ {product.baseUnit}</span></div>
                      <div style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>حداقل سفارش: {toPersianDigits(Number(product.offer.minimumQuantity))} • موجودی قابل تخصیص: {toPersianDigits(Number(product.offer.availableQuantity))}</div>
                      <Link href={`/products/${product.slug}`} style={{ color: "var(--brand)", fontWeight: 700 }}>مشاهده و خرید →</Link>
                    </div>
                  </article>
                );
              })}
            </div>
            <nav className={styles.pageControls} aria-label="صفحه‌بندی">
              {page > 1 && <button type="button" className={styles.pageButton} onClick={() => setPage(page - 1)}>قبل</button>}
              <span style={{ fontSize: "var(--text-sm)" }}>صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}</span>
              {page < totalPages && <button type="button" className={styles.pageButton} onClick={() => setPage(page + 1)}>بعد</button>}
            </nav>
          </>
        )}
      </div>

      <Drawer open={filtersOpen} title="فیلترها" onClose={() => setFiltersOpen(false)}>
        {filterControls}
      </Drawer>
    </div>
  );
}
