import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Feedback";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { StatTile } from "@/components/ui/Surface";
import { DEMO_PRODUCTS, demoCatalogSlugs, findSupplier } from "@/lib/mock/catalog";
import { formatIranianPhone, toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

export function generateStaticParams() {
  return demoCatalogSlugs().suppliers.map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/suppliers/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  return { title: findSupplier(slug)?.name ?? "تأمین‌کننده" };
}

async function SupplierDetailsContent({ params }: { params: PageProps<"/suppliers/[slug]">["params"] }) {
  const { slug } = await params;
  const supplier = findSupplier(slug);
  if (!supplier) notFound();
  const products = DEMO_PRODUCTS.filter((item) => item.supplierSlug === supplier.slug);

  return (
    <div className={styles.pageWrap}>
      <Breadcrumbs
        items={[
          { label: "خانه", href: "/" },
          { label: "تأمین‌کنندگان", href: "/suppliers" },
          { label: supplier.name },
        ]}
      />
      <section className={styles.detailHero} style={{ marginBlockStart: "var(--space-4)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span aria-hidden="true" style={{ fontSize: "2.4rem" }}>🏪</span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <h1 style={{ fontSize: "var(--text-2xl)" }}>{supplier.name}</h1>
              {supplier.verified && <Badge tone="success">تأییدشده</Badge>}
            </div>
            <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-sm)" }}>
              {supplier.city} · {supplier.businessType} · عضو از {toPersianDigits(supplier.joinedYear)}
            </p>
          </div>
        </div>
        <p style={{ marginBlockStart: "var(--space-4)", maxWidth: "44rem", color: "var(--foreground-muted)" }}>
          {supplier.description}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBlockStart: "var(--space-4)" }}>
          {supplier.specialties.map((item) => <Badge key={item} tone="brand">{item}</Badge>)}
        </div>
        <div className={styles.statRow}>
          <StatTile label="امتیاز نمایشی" value={`⭐ ${toPersianDigits(supplier.rating.toFixed(1))}`} />
          <StatTile label="کالا در کاتالوگ" value={toPersianDigits(supplier.productCount)} />
          <StatTile label="نمونه کالا در پیش‌نمایش" value={toPersianDigits(products.length)} />
          <StatTile label="شهر فعالیت" value={supplier.city} />
        </div>
        <div style={{ marginBlockStart: "var(--space-5)", display: "flex", flexWrap: "wrap", gap: "var(--space-3)", alignItems: "center" }}>
          <Link href="/contact" className={buttonClasses("primary", "sm")}>درخواست ارتباط با تأمین‌کننده</Link>
          <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
            شماره نمایشی: {formatIranianPhone("09123456789")}
          </span>
        </div>
      </section>

      <section style={{ marginBlockStart: "var(--space-8)" }}>
        <h2 style={{ fontSize: "var(--text-xl)", marginBlockEnd: "var(--space-5)" }}>کالاهای عرضه‌شده</h2>
        {products.length > 0 ? (
          <div className={styles.cardGrid}>
            {products.map((product) => <ProductCard key={product.slug} product={product} />)}
          </div>
        ) : (
          <div className={styles.infoPanel}>در پیش‌نمایش فعلی کالایی برای این تأمین‌کننده ثبت نشده است.</div>
        )}
      </section>
    </div>
  );
}

export default function SupplierDetailsPage(props: PageProps<"/suppliers/[slug]">) {
  return (
    <Suspense fallback={<div className={styles.pageWrap} aria-busy="true">در حال بارگذاری تأمین‌کننده...</div>}>
      <SupplierDetailsContent params={props.params} />
    </Suspense>
  );
}
