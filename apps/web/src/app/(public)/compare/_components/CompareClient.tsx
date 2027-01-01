"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Select } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { fetchAllProductSlugs, fetchCompare, toToman, unitLabel, type PublicProduct } from "@/lib/api/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { useDemoStore } from "@/lib/state/demo-store";
import styles from "../../public-pages.module.css";

export function CompareClient() {
  const { compare, toggleCompare, clearCompare, refreshSaved } = useDemoStore();
  const compareRef = useRef(compare);
  useEffect(() => { compareRef.current = compare; });
  const compareKey = compare.join(",");
  const [candidate, setCandidate] = useState("");
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [catalog, setCatalog] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [trackedKey, setTrackedKey] = useState(compareKey);
  if (trackedKey !== compareKey) {
    setTrackedKey(compareKey);
    setLoading(true);
    setError(null);
  }

  useEffect(() => { void refreshSaved(); }, [refreshSaved]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const current = compareRef.current;
      const key = current.join(",");
      try {
        const result = key ? await fetchCompare(current) : { items: [], count: 0 };
        if (active) setItems(result.items);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "دریافت کالاهای مقایسه ناموفق بود.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [compareKey]);

  useEffect(() => {
    let active = true;
    fetchAllProductSlugs().then((products) => { if (active) setCatalog(products); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const selected = useMemo(() => items.filter((item) => compare.includes(item.slug)), [items, compare]);
  const available = catalog.filter((item) => !compare.includes(item.slug));

  const rows: Array<{ label: string; render: (product: PublicProduct) => ReactNode }> = [
    { label: "دسته‌بندی", render: (p) => p.category?.name ?? "بدون دسته" },
    { label: "برند", render: (p) => p.brand?.name ?? "بدون برند" },
    { label: "تأمین‌کننده", render: (p) => p.offer.store.name },
    { label: "قیمت پایه هر واحد", render: (p) => p.offer.unitPrice ? formatToman(toToman(p.offer.unitPrice)) : "استعلام قیمت" },
    { label: "قیمت پله‌ای", render: (p) => p.offer.priceTiers.length > 0 ? (
      <ul style={{ paddingInlineStart: "1rem" }}>
        {p.offer.priceTiers.map((tier, index) => (
          <li key={index}>از {toPersianDigits(Number(tier.minimumQuantity))}: {formatToman(toToman(tier.unitPrice))}</li>
        ))}
      </ul>
    ) : "ندارد" },
    { label: "حداقل سفارش", render: (p) => `${toPersianDigits(Number(p.offer.minimumQuantity))} ${unitLabel(p.baseUnit)}` },
    { label: "موجودی قابل تخصیص", render: (p) => `${toPersianDigits(Number(p.offer.availableQuantity))} ${unitLabel(p.baseUnit)}` },
    { label: "زمان آماده‌سازی", render: (p) => `${toPersianDigits(p.offer.preparationDays)} روز` },
    {
      label: "ویژگی‌ها",
      render: (p) => p.attributes.length > 0 ? (
        <ul style={{ paddingInlineStart: "1rem" }}>
          {p.attributes.slice(0, 5).map((attr, index) => <li key={index}>{attr.name}: {attr.value}{attr.unit ? ` ${attr.unit}` : ""}</li>)}
        </ul>
      ) : "ویژگی ثبت نشده",
    },
  ];

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.toolbarFields}>
          <label htmlFor="compare-add" style={{ fontSize: "var(--text-sm)", fontWeight: 700 }}>افزودن کالا به مقایسه:</label>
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
            <option value="">{compare.length >= 4 ? "حداکثر ۴ کالا قابل مقایسه است" : "کالایی را انتخاب کنید..."}</option>
            {available.map((item) => <option key={item.slug} value={item.slug}>{item.name} — {item.offer.store.name}</option>)}
          </Select>
        </div>
        {compare.length > 0 && (
          <button type="button" onClick={clearCompare} style={{ color: "var(--danger)", fontWeight: 700, fontSize: "var(--text-xs)" }}>پاک‌سازی مقایسه</button>
        )}
      </div>

      {error && <Alert tone="danger">{error}</Alert>}
      {loading && selected.length === 0 && compare.length > 0 && <Skeleton lines={5} />}
      {!loading && compare.length === 0 ? (
        <EmptyState
          icon="⇄"
          title="هنوز کالایی برای مقایسه انتخاب نشده است"
          description="از فهرست کالاها یا صفحه جزئیات هر محصول، تا ۴ کالا را به مقایسه اضافه کنید."
          action={<Link href="/products" className={buttonClasses("primary", "sm")}>مشاهده کاتالوگ کالاها</Link>}
        />
      ) : null}

      {selected.length > 0 && (
        <div style={{ overflowX: "auto", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)" }}>
          <table className={styles.compareTable}>
            <caption className="sr-only">جدول مقایسه کالاهای عمده</caption>
            <thead>
              <tr>
                <th scope="col" className={styles.compareRowLabel}>ویژگی</th>
                {selected.map((product) => (
                  <th key={product.slug} scope="col" style={{ minWidth: "13rem" }}>
                    <Link href={`/products/${product.slug}`} style={{ fontWeight: 800, color: "var(--brand)" }}>{product.name}</Link>
                    <div style={{ marginBlockStart: "0.5rem" }}>
                      <button type="button" onClick={() => toggleCompare(product.slug)} style={{ fontSize: "var(--text-xs)", color: "var(--danger)" }}>حذف ×</button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className={styles.compareRowLabel}>{row.label}</th>
                  {selected.map((product) => <td key={product.slug}>{row.render(product)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
