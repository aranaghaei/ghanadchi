"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { PriceDisplay, StatusBadge } from "@/components/ui/Feedback";
import { WholesaleTierTable } from "@/components/marketplace/ProductParts";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { useDemoStore } from "@/lib/state/demo-store";
import type { DemoProduct } from "@/lib/mock/catalog";
import type { StockState } from "@/lib/api/contracts";
import styles from "../product-details-page.module.css";

const STOCK_LABELS: Record<StockState, string> = { in_stock: "موجود در انبار", low_stock: "موجودی محدود", out_of_stock: "موقتاً ناموجود" };

export function ProductPurchasePanel({ product }: { product: DemoProduct }) {
  const [quantity, setQuantity] = useState(product.minOrderQuantity);
  const [added, setAdded] = useState(false);
  const { addToCart, favorites, compare, toggleFavorite, toggleCompare } = useDemoStore();

  const activeTier = useMemo(
    () => [...product.wholesaleTiers].reverse().find((tier) => quantity >= tier.minQuantity) ?? product.wholesaleTiers[0],
    [product.wholesaleTiers, quantity],
  );
  const unitPrice = activeTier?.unitPrice ?? product.basePrice;
  const canOrder = product.stockState !== "out_of_stock";
  const invalidQuantity = quantity < product.minOrderQuantity || quantity > product.stockQuantity;

  const handleAdd = () => {
    if (!canOrder || invalidQuantity) return;
    addToCart(product.slug, quantity);
    setAdded(true);
  };

  return (
    <div className={styles.purchasePanel}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
        <StatusBadge status={product.stockState} label={STOCK_LABELS[product.stockState as StockState] ?? "وضعیت نامشخص"} />
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          موجودی نمایشی: {toPersianDigits(product.stockQuantity)} {product.unit}
        </span>
      </div>

      <div className={styles.priceBox}>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>قیمت واحد برای تعداد انتخابی</span>
        <div style={{ marginBlockStart: "var(--space-2)" }}>
          <PriceDisplay amount={unitPrice} unit={product.unit} size="lg" />
        </div>
        <p style={{ marginBlockStart: "var(--space-2)", fontSize: "var(--text-sm)" }}>
          جمع کل پیش‌نمایش: <strong>{formatToman(unitPrice * quantity)}</strong>
        </p>
      </div>

      <div>
        <strong style={{ display: "block", marginBlockEnd: "var(--space-2)" }}>پله‌های قیمت عمده</strong>
        <WholesaleTierTable tiers={product.wholesaleTiers} activeQuantity={quantity} />
      </div>

      <div className={styles.quantityRow}>
        <label htmlFor="order-quantity" style={{ fontWeight: 700 }}>تعداد سفارش ({product.unit})</label>
        <div className={styles.quantityControl}>
          <button
            type="button"
            aria-label="کاهش تعداد"
            onClick={() => setQuantity((value) => Math.max(product.minOrderQuantity, value - 1))}
          >
            −
          </button>
          <input
            id="order-quantity"
            type="number"
            inputMode="numeric"
            min={product.minOrderQuantity}
            max={product.stockQuantity}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
          />
          <button
            type="button"
            aria-label="افزایش تعداد"
            onClick={() => setQuantity((value) => Math.min(Math.max(product.stockQuantity, product.minOrderQuantity), value + 1))}
          >
            +
          </button>
        </div>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          حداقل سفارش: {toPersianDigits(product.minOrderQuantity)} {product.unit}
        </span>
      </div>

      {invalidQuantity && (
        <Alert tone="danger">
          تعداد واردشده باید بین {toPersianDigits(product.minOrderQuantity)} و {toPersianDigits(product.stockQuantity)} {product.unit} باشد.
        </Alert>
      )}

      <div className={styles.actionRow}>
        <Button variant="primary" size="lg" onClick={handleAdd} disabled={!canOrder || invalidQuantity}>
          افزودن به سبد محلی پیش‌نمایش
        </Button>
        <Button
          variant="secondary"
          onClick={() => toggleFavorite(product.slug)}
          aria-pressed={favorites.includes(product.slug)}
        >
          {favorites.includes(product.slug) ? "♥ در علاقه‌مندی" : "♡ علاقه‌مندی"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => toggleCompare(product.slug)}
          aria-pressed={compare.includes(product.slug)}
        >
          ⇄ مقایسه
        </Button>
      </div>

      {added && (
        <Alert tone="info" title="به سبد محلی اضافه شد">
          این سبد فقط در مرورگر شما ذخیره می‌شود و سفارش واقعی ثبت نشده است.{" "}
          <Link href="/cart" style={{ color: "inherit", fontWeight: 800, textDecoration: "underline" }}>مشاهده سبد</Link>
        </Alert>
      )}
      <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap", fontSize: "var(--text-xs)" }}>
        <Link href={`/suppliers/${product.supplierSlug}`} className={buttonClasses("ghost", "sm")}>
          مشاهده پروفایل تأمین‌کننده ←
        </Link>
        <Link href={`/brands/${product.brandSlug}`} className={buttonClasses("ghost", "sm")}>
          کالاهای برند {product.brandName} ←
        </Link>
      </div>
    </div>
  );
}
