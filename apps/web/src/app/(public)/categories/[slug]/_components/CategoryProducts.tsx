"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Button } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Input, Select } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { fetchProducts, type PublicProduct } from "@/lib/api/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../../../public-pages.module.css";

export function CategoryProducts({ categorySlug, categoryName }: { categorySlug: string; categoryName: string }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(12);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchProducts({ categorySlug, q: query.trim() || undefined, sort, page, pageSize: 12 });
        setItems(data.items);
        setTotal(data.total);
        setPageSize(data.pageSize);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "دریافت کالاهای دسته ناموفق بود.");
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [categorySlug, query, sort, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.toolbarFields}>
          <label htmlFor="category-search" style={{ fontSize: "var(--text-xs)", fontWeight: 700 }}>جست‌وجو در {categoryName}:</label>
          <Input
            id="category-search"
            type="search"
            placeholder="نام کالا، برند یا تأمین‌کننده..."
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            style={{ minWidth: "min(14rem, 100%)" }}
          />
          <Select aria-label="مرتب‌سازی" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
            <option value="newest">جدیدترین</option>
            <option value="price_asc">قیمت کم به زیاد</option>
            <option value="price_desc">قیمت زیاد به کم</option>
            <option value="name_asc">نام (الفبا)</option>
          </Select>
        </div>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          {toPersianDigits(total)} کالای فعال
        </span>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}
      {loading && items.length === 0 ? <Skeleton lines={6} /> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState title="کالای فعالی در این دسته یافت نشد" description="عبارت جست‌وجو را تغییر دهید یا مرتب‌سازی دیگری انتخاب کنید." />
      ) : (
        <div className={styles.cardGrid}>
          {items.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div>
      )}
      {totalPages > 1 && (
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", justifyContent: "center", marginBlockStart: "var(--space-5)" }}>
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>قبل</Button>
          <span style={{ fontSize: "var(--text-sm)" }}>صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}</span>
          <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>بعد</Button>
        </div>
      )}
    </div>
  );
}
