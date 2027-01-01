"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { PriceDisplay, StatusBadge } from "@/components/ui/Feedback";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { addCartItem } from "@/lib/api/commerce";
import { ApiError } from "@/lib/api/client";

type ProductTier = { minimumQuantity: string; maximumQuantity: string | null; unitPrice: string };

type ProductOffer = {
  id: string;
  unitPrice: string | null;
  currency: string;
  minimumQuantity: string;
  maximumQuantity: string | null;
  quantityStep: string;
  availableQuantity: string;
  store: { name: string; slug: string };
  priceTiers?: ProductTier[];
};

export function ProductPurchasePanel({ product }: { product: { name: string; baseUnit: string; offer: ProductOffer | null } }) {
  const offer = product.offer;
  const min = offer ? Number(offer.minimumQuantity) : 1;
  const max = offer?.maximumQuantity ? Number(offer.maximumQuantity) : undefined;
  const step = offer ? Number(offer.quantityStep || "1") : 1;
  const available = offer ? Number(offer.availableQuantity) : 0;
  const [quantity, setQuantity] = useState(min);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const tiers = [...(offer?.priceTiers ?? [])].sort((a, b) => Number(a.minimumQuantity) - Number(b.minimumQuantity));
  const activeTier = [...tiers].reverse().find((tier) => quantity >= Number(tier.minimumQuantity) && (tier.maximumQuantity === null || quantity <= Number(tier.maximumQuantity)));
  const effectiveUnitPriceRial = activeTier?.unitPrice ?? offer?.unitPrice ?? null;
  const unitPrice = effectiveUnitPriceRial ? Number(BigInt(effectiveUnitPriceRial) / 10n) : 0;
  const invalidQuantity = !offer || quantity < min || (max !== undefined && quantity > max) || quantity > available || quantity <= 0;
  const canOrder = !!offer && available > 0;

  const handleAdd = async () => {
    if (!offer || invalidQuantity) return;
    setBusy(true); setError(null); setAdded(false);
    try {
      await addCartItem({ offerId: offer.id, quantity });
      setAdded(true);
      window.dispatchEvent(new Event("cart:changed"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "افزودن به سبد خرید ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
        <StatusBadge status={canOrder ? "in_stock" : "out_of_stock"} label={canOrder ? "موجود / قابل سفارش" : "ناموجود"} />
        {offer && <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>موجودی قابل تخصیص: {toPersianDigits(available)} {product.baseUnit}</span>}
      </div>

      <div style={{ marginTop: "var(--space-4)" }}>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>قیمت واحد</span>
        <div style={{ marginBlockStart: "var(--space-2)" }}>
          {offer?.unitPrice ? <PriceDisplay amount={unitPrice} unit={product.baseUnit} size="lg" /> : <strong>استعلام قیمت</strong>}
        </div>
        {effectiveUnitPriceRial && <p style={{ marginBlockStart: "var(--space-2)", fontSize: "var(--text-sm)" }}>جمع تقریبی: <strong>{formatToman(Math.round(unitPrice * quantity))}</strong></p>}
        {tiers.length > 0 && (
          <div style={{ marginBlockStart: "var(--space-3)", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border-strong)" }}>
                  <th style={{ textAlign: "start", padding: "0.4rem" }}>از تعداد</th>
                  <th style={{ textAlign: "start", padding: "0.4rem" }}>تا تعداد</th>
                  <th style={{ textAlign: "start", padding: "0.4rem" }}>قیمت هر {product.baseUnit}</th>
                </tr>
              </thead>
              <tbody>
                {tiers.map((tier, index) => (
                  <tr key={index} style={{ borderBottom: activeTier?.minimumQuantity === tier.minimumQuantity ? "2px solid var(--brand)" : "1px solid var(--border)", fontWeight: activeTier?.minimumQuantity === tier.minimumQuantity ? 700 : 400 }}>
                    <td style={{ padding: "0.4rem" }}>{toPersianDigits(Number(tier.minimumQuantity))}</td>
                    <td style={{ padding: "0.4rem" }}>{tier.maximumQuantity ? toPersianDigits(Number(tier.maximumQuantity)) : "به بالا"}</td>
                    <td style={{ padding: "0.4rem" }}>{formatToman(Number(BigInt(tier.unitPrice) / 10n))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={{ marginTop: "var(--space-4)" }}>
        <label htmlFor="order-quantity" style={{ fontWeight: 700 }}>تعداد سفارش ({product.baseUnit})</label>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginTop: "0.5rem" }}>
          <button type="button" aria-label="کاهش" onClick={() => setQuantity((v) => Math.max(min, v - step))}>−</button>
          <input id="order-quantity" type="number" inputMode="numeric" min={min} max={max ?? available} step={step} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
          <button type="button" aria-label="افزایش" onClick={() => setQuantity((v) => Math.min(max ?? available, v + step))}>+</button>
        </div>
        {offer && <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>حداقل {toPersianDigits(min)} • گام {toPersianDigits(step)} {max !== undefined ? `• حداکثر ${toPersianDigits(max)}` : ""}</span>}
      </div>

      {invalidQuantity && offer && <div style={{ marginTop: "var(--space-3)" }}><Alert tone="danger">تعداد انتخابی معتبر نیست یا بیش از موجودی/محدودیت فروش است.</Alert></div>}
      {error && <div style={{ marginTop: "var(--space-3)" }}><Alert tone="danger">{error}</Alert></div>}

      <div style={{ marginTop: "var(--space-4)", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <Button variant="primary" size="lg" onClick={() => void handleAdd()} disabled={!canOrder || invalidQuantity || busy}>{busy ? "در حال افزودن..." : "افزودن به سبد خرید"}</Button>
        <Link href="/cart" className={buttonClasses("secondary", "lg")}>مشاهده سبد</Link>
      </div>

      {added && <div style={{ marginTop: "var(--space-3)" }}><Alert tone="success" title="به سبد خرید اضافه شد"><Link href="/cart" style={{ color: "inherit", fontWeight: 800, textDecoration: "underline" }}>رفتن به سبد خرید</Link></Alert></div>}
    </div>
  );
}
