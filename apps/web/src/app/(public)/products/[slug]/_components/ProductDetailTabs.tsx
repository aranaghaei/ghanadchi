import type { PublicProduct } from "@/lib/api/catalog";
import { toToman, unitLabel } from "@/lib/api/catalog";
import { formatToman, toPersianDigits } from "@/lib/format/persian";

/** Product detail tabs rendered from real API product data. */
export function ProductDetailTabs({ product }: { product: PublicProduct }) {
  return (
    <div style={{ display: "grid", gap: "var(--space-5)" }}>
      <section>
        <h2 style={{ fontSize: "var(--text-lg)", marginBlockEnd: "var(--space-3)" }}>مشخصات فنی</h2>
        {product.attributes.length > 0 ? (
          <dl style={{ display: "grid", gap: "0.5rem" }}>
            {product.attributes.map((attr, index) => (
              <div key={`${attr.name}-${index}`} style={{ display: "flex", justifyContent: "space-between", gap: "1rem", padding: "0.5rem 0", borderBottom: "1px solid var(--border)" }}>
                <dt>{attr.name}</dt>
                <dd style={{ fontWeight: 700 }}>{attr.value}{attr.unit ? ` ${attr.unit}` : ""}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p style={{ color: "var(--foreground-muted)" }}>ویژگی ثبت‌شده‌ای برای این کالا وجود ندارد.</p>
        )}
      </section>
      <section>
        <h2 style={{ fontSize: "var(--text-lg)", marginBlockEnd: "var(--space-3)" }}>قیمت پله‌ای عمده</h2>
        {product.offer.priceTiers.length > 0 ? (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr><th style={{ textAlign: "start" }}>از تعداد</th><th style={{ textAlign: "start" }}>تا تعداد</th><th style={{ textAlign: "start" }}>قیمت هر {unitLabel(product.baseUnit)}</th></tr>
            </thead>
            <tbody>
              {product.offer.priceTiers.map((tier, index) => (
                <tr key={index} style={{ borderTop: "1px solid var(--border)" }}>
                  <td>{toPersianDigits(Number(tier.minimumQuantity))}</td>
                  <td>{tier.maximumQuantity ? toPersianDigits(Number(tier.maximumQuantity)) : "به بالا"}</td>
                  <td><strong>{formatToman(toToman(tier.unitPrice))}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p style={{ color: "var(--foreground-muted)" }}>قیمت واحد پایه: <strong>{product.offer.unitPrice ? formatToman(toToman(product.offer.unitPrice)) : "استعلام قیمت"}</strong></p>
        )}
      </section>
    </div>
  );
}
