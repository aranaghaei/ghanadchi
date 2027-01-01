import type { Metadata } from "next";
import { BrandCard } from "@/components/marketplace/EntityCards";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { getServerBrands, type PublicBrand } from "@/lib/api/catalog";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "برندها" };

export default async function BrandsPage() {
  let brands: PublicBrand[] = [];
  try { brands = await getServerBrands(); } catch { /* empty state */ }

  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "برندها" }]} />
        <PageTitle
          eyebrow="برندهای عرضه‌شده"
          title="برندهای معتبر مواد قنادی"
          description="برندهای ثبت‌شده در پایگاه داده قنادچی و تعداد کالاهای فعال هر برند را بررسی کنید."
        />
      </div>
      {brands.length === 0 ? (
        <div className={styles.infoPanel} style={{ marginBlockStart: "var(--space-6)" }}>هنوز برند فعالی در پایگاه داده ثبت نشده است.</div>
      ) : (
        <div className={styles.cardGrid} style={{ marginBlockStart: "var(--space-6)" }}>
          {brands.map((brand) => <BrandCard key={brand.slug} brand={brand} />)}
        </div>
      )}
    </div>
  );
}
