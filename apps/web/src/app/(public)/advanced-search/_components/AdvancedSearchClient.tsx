"use client";

import { useMemo, useState } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";
import { Input, Select } from "@/components/ui/Form";
import { DEMO_BRANDS, DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_SUPPLIERS } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

export function AdvancedSearchClient() {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [supplier, setSupplier] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [stock, setStock] = useState("all");
  const [minRating, setMinRating] = useState("0");
  const [sort, setSort] = useState("relevance");

  const results = useMemo(() => {
    const normalized = term.trim().toLowerCase();
    const filtered = DEMO_PRODUCTS.filter((item) => {
      if (category && item.categorySlug !== category) return false;
      if (brand && item.brandSlug !== brand) return false;
      if (supplier && item.supplierSlug !== supplier) return false;
      if (maxPrice && item.basePrice > Number(maxPrice)) return false;
      if (minOrder && item.minOrderQuantity < Number(minOrder)) return false;
      if (stock !== "all" && item.stockState !== stock) return false;
      if (Number(minRating) > 0 && item.rating < Number(minRating)) return false;
      if (!normalized) return true;
      return `${item.title} ${item.description} ${item.tags.join(" ")} ${item.brandName}`.toLowerCase().includes(normalized);
    });
    if (sort === "price_asc") filtered.sort((a, b) => a.basePrice - b.basePrice);
    if (sort === "price_desc") filtered.sort((a, b) => b.basePrice - a.basePrice);
    if (sort === "moq_asc") filtered.sort((a, b) => a.minOrderQuantity - b.minOrderQuantity);
    if (sort === "rating") filtered.sort((a, b) => b.rating - a.rating);
    return filtered;
  }, [term, category, brand, supplier, maxPrice, minOrder, stock, minRating, sort]);

  const reset = () => {
    setTerm("");
    setCategory("");
    setBrand("");
    setSupplier("");
    setMaxPrice("");
    setMinOrder("");
    setStock("all");
    setMinRating("0");
    setSort("relevance");
  };

  return (
    <div>
      <div className={styles.article}>
        <h2 style={{ marginBlockStart: 0 }}>معیارهای جست‌وجو</h2>
        <div className={styles.formGrid}>
          <div>
            <label htmlFor="adv-term" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              عبارت کلیدی
            </label>
            <Input id="adv-term" type="search" placeholder="نام کالا، توضیحات یا برچسب..." value={term} onChange={(event) => setTerm(event.target.value)} />
          </div>
          <div>
            <label htmlFor="adv-category" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              دسته‌بندی
            </label>
            <Select id="adv-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">همه دسته‌ها</option>
              {DEMO_CATEGORIES.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="adv-brand" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              برند
            </label>
            <Select id="adv-brand" value={brand} onChange={(event) => setBrand(event.target.value)}>
              <option value="">همه برندها</option>
              {DEMO_BRANDS.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="adv-supplier" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              تأمین‌کننده
            </label>
            <Select id="adv-supplier" value={supplier} onChange={(event) => setSupplier(event.target.value)}>
              <option value="">همه تأمین‌کنندگان</option>
              {DEMO_SUPPLIERS.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="adv-price" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              حداکثر قیمت پایه (تومان)
            </label>
            <Input id="adv-price" type="number" min={0} placeholder="مثلاً ۵۰۰۰۰۰" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
          </div>
          <div>
            <label htmlFor="adv-moq" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              حداکثر حداقل سفارش
            </label>
            <Input id="adv-moq" type="number" min={0} placeholder="مثلاً ۵" value={minOrder} onChange={(event) => setMinOrder(event.target.value)} />
          </div>
          <div>
            <label htmlFor="adv-stock" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              وضعیت موجودی
            </label>
            <Select id="adv-stock" value={stock} onChange={(event) => setStock(event.target.value)}>
              <option value="all">همه وضعیت‌ها</option>
              <option value="in_stock">موجود</option>
              <option value="low_stock">موجودی کم</option>
              <option value="out_of_stock">ناموجود</option>
            </Select>
          </div>
          <div>
            <label htmlFor="adv-rating" style={{ display: "block", marginBlockEnd: "0.4rem", fontSize: "var(--text-sm)", fontWeight: 700 }}>
              حداقل امتیاز
            </label>
            <Select id="adv-rating" value={minRating} onChange={(event) => setMinRating(event.target.value)}>
              <option value="0">بدون محدودیت</option>
              <option value="4.5">۴٫۵ و بالاتر</option>
              <option value="4.8">۴٫۸ و بالاتر</option>
            </Select>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", marginBlockStart: "var(--space-5)" }}>
          <Button onClick={reset} variant="secondary">پاک‌سازی معیارها</Button>
          <span style={{ alignSelf: "center", fontSize: "var(--text-sm)", color: "var(--foreground-muted)" }}>
            {toPersianDigits(results.length)} نتیجه · بازه قیمتی نمایشی تا {formatToman(1380000)}
          </span>
        </div>
      </div>

      <div className={styles.toolbar}>
        <strong>نتایج جست‌وجو</strong>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <label htmlFor="adv-sort" style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>مرتب‌سازی:</label>
          <Select id="adv-sort" value={sort} onChange={(event) => setSort(event.target.value)} style={{ minWidth: "min(11rem, 100%)" }}>
            <option value="relevance">مرتبط‌ترین</option>
            <option value="price_asc">قیمت کم به زیاد</option>
            <option value="price_desc">قیمت زیاد به کم</option>
            <option value="moq_asc">حداقل سفارش کمتر</option>
            <option value="rating">امتیاز بالاتر</option>
          </Select>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="هیچ کالایی با این معیارها مطابقت ندارد"
          action={<button type="button" onClick={reset} className={buttonClasses("secondary", "sm")}>بازنشانی جست‌وجو</button>}
        />
      ) : (
        <div className={styles.cardGrid}>
          {results.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div>
      )}
    </div>
  );
}
