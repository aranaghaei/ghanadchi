import type { Metadata } from "next";
import { BrandCard } from "@/components/marketplace/EntityCards";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import { DEMO_BRANDS } from "@/lib/mock/catalog";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "برندها" };

export default function BrandsPage() {
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "برندها" }]} />
        <PageTitle
          eyebrow="برندهای عرضه‌شده"
          title="برندهای معتبر مواد قنادی"
          description="برندهای داخلی و بین‌المللی در کاتالوگ نمایشی بازار قنادچی را بررسی کنید."
          action={<DemoNotice />}
        />
      </div>
      <div className={styles.cardGrid} style={{ marginBlockStart: "var(--space-6)" }}>
        {DEMO_BRANDS.map((brand) => <BrandCard key={brand.slug} brand={brand} />)}
      </div>
    </div>
  );
}
