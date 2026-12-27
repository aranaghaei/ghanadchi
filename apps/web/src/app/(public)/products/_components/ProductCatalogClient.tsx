"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Drawer } from "@/components/ui/Overlay";
import { Badge, EmptyState } from "@/components/ui/Feedback";
import { Input, Select } from "@/components/ui/Form";
import { DEMO_BRANDS, DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_SUPPLIERS } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../product-list-page.module.css";

const PAGE_SIZE = 8;

export function ProductCatalogClient() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [brand, setBrand] = useState(searchParams.get("brand") ?? "");
  const [supplier, setSupplier] = useState(searchParams.get("supplier") ?? "");
  const [sort, setSort] = useState("featured");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const result = DEMO_PRODUCTS.filter((item) => {
      if (category && item.categorySlug !== category) return false;
      if (brand && item.brandSlug !== brand) return false;
      if (supplier && item.supplierSlug !== supplier) return false;
      if (onlyAvailable && item.stockState === "out_of_stock") return false;
      if (!normalized) return true;
      return [item.title, item.brandName, item.categoryName, item.supplierName, ...item.tags]
        .join(" ")
        .toLowerCase()
        .includes(normalized);
    });
    if (sort === "price_asc") result.sort((a, b) => a.basePrice - b.basePrice);
    if (sort === "price_desc") result.sort((a, b) => b.basePrice - a.basePrice);
    if (sort === "rating") result.sort((a, b) => b.rating - a.rating);
    return result;
  }, [query, category, brand, supplier, sort, onlyAvailable]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const reset = () => {
    setQuery("");
    setCategory("");
    setBrand("");
    setSupplier("");
    setOnlyAvailable(false);
    setSort("featured");
    setPage(1);
  };

  const filterControls = (
    <div className={styles.filters}>
      <div className={styles.filterGroup}>
        <label className={styles.filterTitle} htmlFor="catalog-query">جست‌وجو در کالاها</label>
        <Input
          id="catalog-query"
          type="search"
          placeholder="نام کالا یا برند..."
          value={query}
          onChange={(event) => { setQuery(event.target.value); setPage(1); }}
        />
      </div>

      <fieldset className={styles.filterGroup} style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className={styles.filterTitle}>دسته‌بندی</legend>
        <label className={styles.checkOption}>
          <input type="radio" name="catalog-category" checked={category === ""} onChange={() => { setCategory(""); setPage(1); }} />
          همه دسته‌ها
        </label>
        {DEMO_CATEGORIES.map((item) => (
          <label key={item.slug} className={styles.checkOption}>
            <input
              type="radio"
              name="catalog-category"
              checked={category === item.slug}
              onChange={() => { setCategory(item.slug); setPage(1); }}
            />
            {item.title}
          </label>
        ))}
      </fieldset>

      <div className={styles.filterGroup}>
        <label className={styles.filterTitle} htmlFor="catalog-brand">برند</label>
        <Select id="catalog-brand" value={brand} onChange={(event) => { setBrand(event.target.value); setPage(1); }}>
          <option value="">همه برندها</option>
          {DEMO_BRANDS.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </Select>
      </div>

      <div className={styles.filterGroup}>
        <label className={styles.filterTitle} htmlFor="catalog-supplier">تأمین‌کننده</label>
        <Select id="catalog-supplier" value={supplier} onChange={(event) => { setSupplier(event.target.value); setPage(1); }}>
          <option value="">همه تأمین‌کنندگان</option>
          {DEMO_SUPPLIERS.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </Select>
      </div>

      <label className={styles.checkOption}>
        <input type="checkbox" checked={onlyAvailable} onChange={(event) => { setOnlyAvailable(event.target.checked); setPage(1); }} />
        فقط کالاهای موجود
      </label>
    </div>
  );

  const chips: Array<{ label: string; onRemove: () => void }> = [];
  if (query) chips.push({ label: `جست‌وجو: ${query}`, onRemove: () => setQuery("") });
  if (category) chips.push({ label: DEMO_CATEGORIES.find((c) => c.slug === category)?.title ?? category, onRemove: () => setCategory("") });
  if (brand) chips.push({ label: DEMO_BRANDS.find((b) => b.slug === brand)?.title ?? brand, onRemove: () => setBrand("") });
  if (supplier) chips.push({ label: DEMO_SUPPLIERS.find((s) => s.slug === supplier)?.name ?? supplier, onRemove: () => setSupplier("") });
  if (onlyAvailable) chips.push({ label: "فقط موجود", onRemove: () => setOnlyAvailable(false) });

  return (
    <div className={styles.layout}>
      <div className={styles.desktopFilters}>{filterControls}</div>
      <div>
        <div className={styles.resultsHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <button type="button" className={styles.mobileFilterButton} onClick={() => setFiltersOpen(true)}>
              ⚙ فیلترها
            </button>
            <strong>{toPersianDigits(filtered.length)} کالا</strong>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <label htmlFor="catalog-sort" style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>مرتب‌سازی:</label>
            <Select id="catalog-sort" value={sort} onChange={(event) => setSort(event.target.value)} style={{ minWidth: "min(10rem, 100%)" }}>
              <option value="featured">پیشنهادی</option>
              <option value="price_asc">قیمت: کم به زیاد</option>
              <option value="price_desc">قیمت: زیاد به کم</option>
              <option value="rating">امتیاز کاربران</option>
            </Select>
          </div>
        </div>

        {chips.length > 0 && (
          <div className={styles.activeChips}>
            {chips.map((chip) => (
              <button key={chip.label} type="button" onClick={chip.onRemove}>
                <Badge tone="brand">{chip.label} ×</Badge>
              </button>
            ))}
            <button type="button" onClick={reset} style={{ fontSize: "var(--text-xs)", color: "var(--brand)", fontWeight: 700 }}>
              پاک‌سازی همه
            </button>
          </div>
        )}

        {visible.length === 0 ? (
          <div style={{ marginBlockStart: "var(--space-5)" }}>
            <EmptyState
              title="کالایی با این شرایط یافت نشد"
              description="فیلترها را گشادتر کنید یا جست‌وجوی دیگری امتحان نمایید."
              action={<button type="button" onClick={reset} style={{ color: "var(--brand)", fontWeight: 700 }}>بازنشانی فیلترها</button>}
            />
          </div>
        ) : (
          <>
            <div className={styles.grid} style={{ marginBlockStart: "var(--space-5)" }}>
              {visible.map((product) => <ProductCard key={product.slug} product={product} />)}
            </div>
            <nav className={styles.pageControls} aria-label="صفحه‌بندی کالاها">
              {safePage > 1 && (
                <button type="button" className={styles.pageButton} onClick={() => setPage(safePage - 1)}>قبل</button>
              )}
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPage(item)}
                  className={[styles.pageButton, item === safePage ? styles.pageButtonActive : ""].join(" ")}
                  aria-current={item === safePage ? "page" : undefined}
                >
                  {toPersianDigits(item)}
                </button>
              ))}
              {safePage < totalPages && (
                <button type="button" className={styles.pageButton} onClick={() => setPage(safePage + 1)}>بعد</button>
              )}
            </nav>
          </>
        )}
      </div>

      <Drawer open={filtersOpen} title="فیلترهای کالاها" onClose={() => setFiltersOpen(false)}>
        {filterControls}
        <div style={{ display: "flex", gap: "var(--space-2)", marginBlockStart: "var(--space-4)" }}>
          <button type="button" onClick={() => setFiltersOpen(false)} style={{ color: "var(--brand)", fontWeight: 800 }}>
            نمایش {toPersianDigits(filtered.length)} نتیجه
          </button>
        </div>
      </Drawer>
    </div>
  );
}
