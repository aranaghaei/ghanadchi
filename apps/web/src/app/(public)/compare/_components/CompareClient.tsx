"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, EmptyState } from "@/components/ui/Feedback";
import { Select } from "@/components/ui/Form";
import { DEMO_PRODUCTS, findProduct } from "@/lib/mock/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { useDemoStore } from "@/lib/state/demo-store";
import styles from "../../public-pages.module.css";

export function CompareClient() {
  const { compare, toggleCompare, clearCompare } = useDemoStore();
  const [candidate, setCandidate] = useState("");

  const selected = useMemo(
    () =>
      compare
        .map((slug) => findProduct(slug))
        .filter((item): item is NonNullable<typeof item> => item !== undefined),
    [compare],
  );
  const available = DEMO_PRODUCTS.filter((item) => !compare.includes(item.slug));

  const rows: Array<{ label: string; render: (product: (typeof selected)[number]) => ReactNode }> = [
    { label: "دسته‌بندی", render: (p) => p.categoryName },
    { label: "برند", render: (p) => p.brandName },
    { label: "تأمین‌کننده", render: (p) => p.supplierName },
    { label: "قیمت پایه", render: (p) => formatToman(p.basePrice) },
    { label: "قیمت پله‌ای (از ۲۵ واحد)", render: (p) => formatToman(p.wholesaleTiers[p.wholesaleTiers.length - 1]?.unitPrice ?? p.basePrice) },
    { label: "حداقل سفارش", render: (p) => `${toPersianDigits(p.minOrderQuantity)} ${p.unit}` },
    { label: "موجودی نمایشی", render: (p) => `${toPersianDigits(p.stockQuantity)} ${p.unit}` },
    { label: "امتیاز نمایشی", render: (p) => `⭐ ${toPersianDigits(p.rating.toFixed(1))} (${toPersianDigits(p.reviewCount)} نظر)` },
    {
      label: "مشخصات کلیدی",
      render: (p) => (
        <ul style={{ paddingInlineStart: "1rem" }}>
          {p.specifications.slice(0, 3).map((spec) => (
            <li key={spec.label}>{spec.label}: {spec.value}</li>
          ))}
        </ul>
      ),
    },
  ];

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.toolbarFields}>
          <label htmlFor="compare-add" style={{ fontSize: "var(--text-sm)", fontWeight: 700 }}>
            افزودن کالا به مقایسه:
          </label>
          <Select
            id="compare-add"
            value={candidate}
            onChange={(event) => {
              if (event.target.value) toggleCompare(event.target.value);
              setCandidate("");
            }}
            disabled={compare.length >= 4 || available.length === 0}
            style={{ minWidth: "min(18rem, 100%)" }}
          >
            <option value="">
              {compare.length >= 4 ? "حداکثر ۴ کالا قابل مقایسه است" : "کالایی را انتخاب کنید..."}
            </option>
            {available.map((item) => (
              <option key={item.slug} value={item.slug}>{item.title}</option>
            ))}
          </Select>
        </div>
        {selected.length > 0 && (
          <button type="button" onClick={clearCompare} style={{ color: "var(--danger)", fontWeight: 700, fontSize: "var(--text-xs)" }}>
            پاک‌سازی مقایسه
          </button>
        )}
      </div>

      {selected.length === 0 ? (
        <EmptyState
          icon="⇄"
          title="هنوز کالایی برای مقایسه انتخاب نشده است"
          description="از فهرست کالاها یا صفحه جزئیات هر محصول، تا ۴ کالا را به مقایسه اضافه کنید."
          action={<Link href="/products" className={buttonClasses("primary", "sm")}>مشاهده کاتالوگ کالاها</Link>}
        />
      ) : (
        <div style={{ overflowX: "auto", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)" }}>
          <table className={styles.compareTable}>
            <caption className="sr-only">جدول مقایسه کالاهای عمده</caption>
            <thead>
              <tr>
                <th scope="col" className={styles.compareRowLabel}>ویژگی</th>
                {selected.map((product) => (
                  <th key={product.slug} scope="col" style={{ minWidth: "13rem" }}>
                    <Link href={`/products/${product.slug}`} style={{ fontWeight: 800, color: "var(--brand)" }}>
                      {product.title}
                    </Link>
                    <div style={{ marginBlockStart: "0.5rem" }}>
                      <button
                        type="button"
                        onClick={() => toggleCompare(product.slug)}
                        style={{ fontSize: "var(--text-xs)", color: "var(--danger)" }}
                      >
                        حذف ×
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className={styles.compareRowLabel}>{row.label}</th>
                  {selected.map((product) => (
                    <td key={product.slug}>{row.render(product)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ padding: "var(--space-4)" }}>
            <Badge tone="warning">مقایسه بر اساس داده‌های نمایشی کاتالوگ است و جایگزین استعلام رسمی از تأمین‌کننده نیست.</Badge>
          </div>
        </div>
      )}
    </div>
  );
}
