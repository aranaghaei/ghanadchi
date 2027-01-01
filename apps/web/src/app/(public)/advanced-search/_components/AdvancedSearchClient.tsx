"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Input, Select } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { fetchProducts, flattenCategoriesWithDepth, type PublicBrand, type PublicCategory, type PublicProduct, type PublicSupplier } from "@/lib/api/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

type Props = { categories: PublicCategory[]; brands: PublicBrand[]; suppliers: PublicSupplier[] };

export function AdvancedSearchClient({ categories, brands, suppliers }: Props) {
  const searchParams = useSearchParams();
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState(searchParams.get("categorySlug") ?? "");
  const [brand, setBrand] = useState("");
  const [supplier, setSupplier] = useState(searchParams.get("storeSlug") ?? "");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [attributeName, setAttributeName] = useState("");
  const [attributeValue, setAttributeValue] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(12);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const flatCategories = flattenCategoriesWithDepth(categories);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchProducts({
          q: term.trim() || undefined,
          categorySlug: category || undefined,
          brandSlug: brand || undefined,
          storeSlug: supplier || undefined,
          minPrice: /^\d+$/.test(minPrice.trim()) ? minPrice.trim() : undefined,
          maxPrice: /^\d+$/.test(maxPrice.trim()) ? maxPrice.trim() : undefined,
          attributeName: attributeName.trim() || undefined,
          attributeValue: attributeValue.trim() || undefined,
          sort,
          page,
          pageSize: 12,
        });
        setItems(data.items);
        setTotal(data.total);
        setPageSize(data.pageSize);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "جست‌وجو ناموفق بود.");
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [term, category, brand, supplier, minPrice, maxPrice, attributeName, attributeValue, sort, page]);

  const reset = () => {
    setTerm(""); setCategory(""); setBrand(""); setSupplier(""); setMinPrice(""); setMaxPrice("");
    setAttributeName(""); setAttributeValue(""); setSort("newest"); setPage(1);
  };
  const change = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className={styles.article}>
        <h2 style={{ marginBlockStart: 0 }}>معیارهای جست‌وجو</h2>
        <div className={styles.formGrid}>
          <div>
            <label htmlFor="adv-term" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>عبارت کلیدی</label>
            <Input id="adv-term" type="search" placeholder="نام کالا، توضیحات، برند..." value={term} onChange={(event) => { setTerm(event.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="adv-category" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>دسته‌بندی</label>
            <Select id="adv-category" value={category} onChange={(event) => change(setCategory)(event.target.value)}>
              <option value="">همه دسته‌ها</option>
              {flatCategories.map((item) => <option key={item.id} value={item.slug}>{item.depth > 0 ? `↳ ${item.name}` : item.name}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="adv-brand" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>برند</label>
            <Select id="adv-brand" value={brand} onChange={(event) => change(setBrand)(event.target.value)}>
              <option value="">همه برندها</option>
              {brands.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="adv-supplier" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>تأمین‌کننده</label>
            <Select id="adv-supplier" value={supplier} onChange={(event) => change(setSupplier)(event.target.value)}>
              <option value="">همه تأمین‌کنندگان</option>
              {suppliers.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="adv-min-price" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>حداقل قیمت پایه (تومان)</label>
            <Input id="adv-min-price" type="number" min={0} step={1} placeholder="مثلاً ۱۰۰۰۰۰" value={minPrice} onChange={(event) => { setMinPrice(event.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="adv-price" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>حداکثر قیمت پایه (تومان)</label>
            <Input id="adv-price" type="number" min={0} step={1} placeholder="مثلاً ۵۰۰۰۰۰" value={maxPrice} onChange={(event) => { setMaxPrice(event.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="adv-attr-name" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>نام ویژگی</label>
            <Input id="adv-attr-name" placeholder="مثلاً درصد کاکائو" value={attributeName} onChange={(event) => { setAttributeName(event.target.value); setPage(1); }} />
          </div>
          <div>
            <label htmlFor="adv-attr-value" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>مقدار ویژگی</label>
            <Input id="adv-attr-value" placeholder="مثلاً ۷۰" value={attributeValue} onChange={(event) => { setAttributeValue(event.target.value); setPage(1); }} />
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", marginBlockStart: "var(--space-5)" }}>
          <Button onClick={reset} variant="secondary">پاک‌سازی معیارها</Button>
          <span style={{ alignSelf: "center", fontSize: "var(--text-sm)", color: "var(--foreground-muted)" }}>
            {toPersianDigits(total)} کالای فعال
          </span>
        </div>
      </div>

      <div className={styles.toolbar}>
        <strong>نتایج جست‌وجو</strong>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <label htmlFor="adv-sort" style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>مرتب‌سازی:</label>
          <Select id="adv-sort" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }} style={{ minWidth: "min(11rem, 100%)" }}>
            <option value="newest">جدیدترین</option>
            <option value="price_asc">قیمت کم به زیاد</option>
            <option value="price_desc">قیمت زیاد به کم</option>
            <option value="name_asc">نام (الفبا)</option>
          </Select>
        </div>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}
      {loading && items.length === 0 ? <Skeleton lines={6} /> : null}
      {!loading && items.length === 0 && !error ? (
        <EmptyState
          title="هیچ کالایی با این معیارها مطابقت ندارد"
          action={<button type="button" onClick={reset} className={buttonClasses("secondary", "sm")}>بازنشانی جست‌وجو</button>}
        />
      ) : (
        <div className={styles.cardGrid}>
          {items.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div>
      )}
      {totalPages > 1 && (
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", justifyContent: "center", marginBlockStart: "var(--space-5)" }}>
          <Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>قبل</Button>
          <span style={{ fontSize: "var(--text-sm)" }}>صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}</span>
          <Button size="sm" variant="secondary" disabled={page >= totalPages || loading} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>بعد</Button>
        </div>
      )}
    </div>
  );
}
