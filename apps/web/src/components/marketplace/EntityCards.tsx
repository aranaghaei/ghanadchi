import Image from "next/image";
import Link from "next/link";
import { toPersianDigits } from "@/lib/format/persian";
import { getCategoryImageSrc } from "@/lib/catalog-images";
import { Badge } from "@/components/ui/Feedback";
import styles from "./marketplace.module.css";

export type CategoryCardData = {
  slug: string;
  name: string;
  description?: string | null;
  iconKey?: string | null;
  imageKey?: string | null;
  productCount?: number;
};

export type BrandCardData = {
  slug: string;
  name: string;
  description?: string | null;
  originCountry?: string | null;
  productCount?: number;
};

export type SupplierCardData = {
  slug: string;
  name: string;
  city?: string | null;
  businessType: string;
  productCount?: number;
  rating?: number;
  verified?: boolean;
  description?: string | null;
  supportPhone?: string | null;
};

export function CategoryCard({ category }: { category: CategoryCardData }) {
  const imageSrc = getCategoryImageSrc(category);
  return (
    <Link href={`/categories/${category.slug}`} className={`${styles.entityCard} ${styles.categoryCard}`}>
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt=""
          fill
          sizes="(min-width: 64rem) 25vw, (min-width: 40rem) 50vw, 100vw"
          className={styles.categoryCardImage}
        />
      ) : null}
      <span className={styles.categoryCardOverlay} aria-hidden="true" />
      <div className={styles.categoryCardBody}>
        <span className={styles.entityIcon} aria-hidden="true">{category.iconKey ?? "◆"}</span>
        <h3 style={{ fontSize: "var(--text-sm)" }}>{category.name}</h3>
        <p style={{ fontSize: "var(--text-xs)" }}>{category.description}</p>
        <span className={styles.categoryCardFoot}>
          {toPersianDigits(category.productCount ?? 0)} کالا ←
        </span>
      </div>
    </Link>
  );
}

export function BrandCard({ brand }: { brand: BrandCardData }) {
  return (
    <Link href={`/brands/${brand.slug}`} className={styles.entityCard}>
      <span className={styles.entityIcon} aria-hidden="true">◆</span>
      <h3 style={{ fontSize: "var(--text-sm)" }}>{brand.name}</h3>
      {brand.originCountry && (
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>منشأ: {brand.originCountry}</span>
      )}
      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{brand.description}</p>
      <span style={{ marginBlockStart: "auto", fontSize: "var(--text-xs)", color: "var(--copper-dark)", fontWeight: 700 }}>
        {toPersianDigits(brand.productCount ?? 0)} کالا ←
      </span>
    </Link>
  );
}

export function SupplierCard({ supplier, showPhone = false }: { supplier: SupplierCardData; showPhone?: boolean }) {
  return (
    <Link href={`/suppliers/${supplier.slug}`} className={styles.entityCard}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
        <span className={styles.entityIcon} aria-hidden="true">🏪</span>
        {supplier.verified && <Badge tone="success">تأییدشده</Badge>}
      </div>
      <h3 style={{ fontSize: "var(--text-sm)" }}>{supplier.name}</h3>
      <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
        {supplier.city ? `${supplier.city} · ` : ""}{supplier.businessType}
      </span>
      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{supplier.description}</p>
      {showPhone && supplier.supportPhone && (
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          پشتیبانی: {toPersianDigits(supplier.supportPhone)}
        </span>
      )}
      <span style={{ marginBlockStart: "auto", fontSize: "var(--text-xs)", color: "var(--copper-dark)", fontWeight: 700 }}>
        ⭐ {toPersianDigits((supplier.rating ?? 0).toFixed(1))} · {toPersianDigits(supplier.productCount ?? 0)} کالا ←
      </span>
    </Link>
  );
}
