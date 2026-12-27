import Link from "next/link";
import type { DemoBrand, DemoCategory, DemoSupplier } from "@/lib/mock/catalog";
import { formatIranianPhone, toPersianDigits } from "@/lib/format/persian";
import { Badge } from "@/components/ui/Feedback";
import styles from "./marketplace.module.css";

export function CategoryCard({ category }: { category: DemoCategory }) {
  return (
    <Link href={`/categories/${category.slug}`} className={styles.entityCard}>
      <span className={styles.entityIcon} aria-hidden="true">{category.icon}</span>
      <h3 style={{ fontSize: "var(--text-sm)" }}>{category.title}</h3>
      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{category.description}</p>
      <span style={{ marginBlockStart: "auto", fontSize: "var(--text-xs)", color: "var(--copper-dark)", fontWeight: 700 }}>
        {toPersianDigits(category.productCount)} کالا ←
      </span>
    </Link>
  );
}

export function BrandCard({ brand }: { brand: DemoBrand }) {
  return (
    <Link href={`/brands/${brand.slug}`} className={styles.entityCard}>
      <span className={styles.entityIcon} aria-hidden="true">◆</span>
      <h3 style={{ fontSize: "var(--text-sm)" }}>{brand.title}</h3>
      <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>منشأ: {brand.origin}</span>
      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{brand.description}</p>
      <span style={{ marginBlockStart: "auto", fontSize: "var(--text-xs)", color: "var(--copper-dark)", fontWeight: 700 }}>
        {toPersianDigits(brand.productCount)} کالا ←
      </span>
    </Link>
  );
}

export function SupplierCard({ supplier, showPhone = false }: { supplier: DemoSupplier; showPhone?: boolean }) {
  return (
    <Link href={`/suppliers/${supplier.slug}`} className={styles.entityCard}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
        <span className={styles.entityIcon} aria-hidden="true">🏪</span>
        {supplier.verified && <Badge tone="success">تأییدشده</Badge>}
      </div>
      <h3 style={{ fontSize: "var(--text-sm)" }}>{supplier.name}</h3>
      <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
        {supplier.city} · {supplier.businessType}
      </span>
      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{supplier.description}</p>
      {showPhone && (
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          تماس: {formatIranianPhone("09123456789")}
        </span>
      )}
      <span style={{ marginBlockStart: "auto", fontSize: "var(--text-xs)", color: "var(--copper-dark)", fontWeight: 700 }}>
        ⭐ {toPersianDigits(supplier.rating.toFixed(1))} · {toPersianDigits(supplier.productCount)} کالا ←
      </span>
    </Link>
  );
}
