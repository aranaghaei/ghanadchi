import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { StatTile } from "@/components/ui/Surface";
import { getServerSupplier, NotFoundError, type PublicSupplier, type ProductListResponse } from "@/lib/api/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

type SupplierDetail = { supplier: PublicSupplier; products: ProductListResponse };

export async function generateMetadata(props: PageProps<"/suppliers/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  try {
    return { title: (await getServerSupplier(slug)).supplier.name };
  } catch {
    return { title: "تأمین‌کننده" };
  }
}

export default async function SupplierDetailsPage(props: PageProps<"/suppliers/[slug]">) {
  const { slug } = await props.params;
  let data: SupplierDetail;
  try {
    data = await getServerSupplier(slug, 1, 24);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const { supplier, products } = data;

  return (
    <div className={styles.pageWrap}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "تأمین‌کنندگان", href: "/suppliers" }, { label: supplier.name }]} />
      <section className={styles.detailHero} style={{ marginBlockStart: "var(--space-4)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span aria-hidden="true" style={{ fontSize: "2.4rem" }}>🏪</span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <h1 style={{ fontSize: "var(--text-2xl)" }}>{supplier.name}</h1>
              {supplier.verified && <Badge tone="success">تأییدشده</Badge>}
            </div>
            <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-sm)" }}>
              {[supplier.city, supplier.businessType].filter(Boolean).join(" · ")}
              {supplier.organizationName ? ` · ${supplier.organizationName}` : ""}
            </p>
          </div>
        </div>
        {supplier.description && (
          <p style={{ marginBlockStart: "var(--space-4)", maxWidth: "44rem", color: "var(--foreground-muted)" }}>{supplier.description}</p>
        )}
        <div className={styles.statRow}>
          <StatTile label="امتیاز فروشگاه" value={`⭐ ${toPersianDigits((supplier.rating ?? 0).toFixed(1))}`} detail={`${toPersianDigits(supplier.ratingCount)} نظر`} />
          <StatTile label="کالاهای فعال" value={toPersianDigits(products.total)} />
          <StatTile label="شهر فعالیت" value={supplier.city ?? "نامشخص"} />
          <StatTile label="نوع فعالیت" value={supplier.businessType} />
        </div>
        <div style={{ marginBlockStart: "var(--space-5)", display: "flex", flexWrap: "wrap", gap: "var(--space-3)", alignItems: "center" }}>
          <Link href={`/advanced-search?storeSlug=${encodeURIComponent(supplier.slug)}`} className={buttonClasses("primary", "sm")}>جست‌وجو در کالاهای این تأمین‌کننده</Link>
          {supplier.supportPhone && (
            <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
              شماره پشتیبانی: {toPersianDigits(supplier.supportPhone)}
            </span>
          )}
        </div>
      </section>

      <section style={{ marginBlockStart: "var(--space-8)" }}>
        <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-5)" }}>کالاهای عرضه‌شده</h2>
        {products.items.length > 0 ? (
          <div className={styles.cardGrid}>
            {products.items.map((product) => <ProductCard key={product.slug} product={product} />)}
          </div>
        ) : (
          <div className={styles.infoPanel}>در حال حاضر کالای فعالی برای این تأمین‌کننده عرضه نشده است.</div>
        )}
      </section>
    </div>
  );
}
