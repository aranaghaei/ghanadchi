import { formatToman, toPersianDigits } from "@/lib/format/persian";
import styles from "./marketplace.module.css";

export type TierView = { minQuantity: number; maxQuantity?: number | null; unitPrice: number };

export function WholesaleTierTable({
  tiers,
  activeQuantity,
}: {
  tiers: TierView[];
  activeQuantity: number;
}) {
  const activeTier = [...tiers].reverse().find((tier) => activeQuantity >= tier.minQuantity) ?? tiers[0];
  return (
    <table className={styles.tierTable}>
      <thead>
        <tr>
          <th scope="col">حداقل تعداد سفارش</th>
          <th scope="col">قیمت هر واحد</th>
          <th scope="col">وضعیت</th>
        </tr>
      </thead>
      <tbody>
        {tiers.map((tier) => {
          const isActive = activeTier?.minQuantity === tier.minQuantity;
          return (
            <tr key={tier.minQuantity} className={isActive ? styles.tierActive : undefined}>
              <td>از {toPersianDigits(tier.minQuantity)} واحد</td>
              <td>{formatToman(tier.unitPrice)}</td>
              <td>{isActive ? "قیمت انتخاب‌شده" : "قابل انتخاب"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export type AttributeView = { name: string; value: string; unit?: string | null };

export function SpecificationList({ attributes }: { attributes: AttributeView[] }) {
  return (
    <dl className={styles.specList}>
      {attributes.map((item, index) => (
        <div key={`${item.name}-${index}`} className={styles.specRow}>
          <dt>{item.name}</dt>
          <dd style={{ fontWeight: 700 }}>{item.value}{item.unit ? ` ${item.unit}` : ""}</dd>
        </div>
      ))}
    </dl>
  );
}
