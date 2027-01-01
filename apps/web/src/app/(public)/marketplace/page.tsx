import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle, StatTile } from "@/components/ui/Surface";
import { LoadingState } from "@/components/ui/Feedback";
import { getServerMarketplaceStats } from "@/lib/api/catalog-server";
import { toPersianDigits } from "@/lib/format/persian";
import { MarketplaceFlow } from "./_components/MarketplaceFlow";
import styles from "./marketplace-page.module.css";

export const metadata: Metadata = { title: "معرفی بازار عمده" };

export default function MarketplacePage() {
  return (
    <div style={{ maxWidth: "var(--container-max)", marginInline: "auto", padding: "var(--space-6) var(--space-4)" }}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "معرفی بازار" }]} />
      <div className={styles.intro} style={{ marginBlockStart: "var(--space-4)" }}>
        <span style={{ fontSize: "var(--text-xs)", fontWeight: 800, color: "var(--brand)" }}>بازار تخصصی B2B</span>
        <h1 className={styles.introTitle}>قنادچی؛ پیوند تأمین و خرید در صنعت شیرینی‌پزی</h1>
        <p className={styles.introText}>
          این بازار برای خریداران حرفه‌ای، قنادی‌ها، شیرینی‌فروشی‌ها، نانوایی‌ها و تأمین‌کنندگان
          طراحی شده است تا معاملات عمده با اطلاعات شفاف‌تر و ارتباط مستقیم‌تر انجام شود.
        </p>
        <Suspense fallback={<div className={styles.metricRow}><LoadingState label="در حال دریافت آمار..." /></div>}>
          <MarketplaceStats />
        </Suspense>
      </div>

      <PageTitle
        eyebrow="دسترسی و نقش‌ها"
        title="هر کسب‌وکار، فضای کاری متناسب با خود"
        description="رابط کاربری خریدار، تأمین‌کننده و مدیریت به‌طور جداگانه طراحی شده تا هر نقش تنها ابزارهای مربوط به خود را ببیند."
      />
      <MarketplaceFlow />
    </div>
  );
}

async function MarketplaceStats() {
  let stats = { productsCount: 0, categoriesCount: 0, brandsCount: 0, suppliersCount: 0 };
  try {
    stats = await getServerMarketplaceStats();
  } catch {
    // Render zeroes when the API is unreachable; no fabricated numbers.
  }
  return (
    <div className={styles.metricRow}>
      <StatTile label="کالاهای فعال" value={toPersianDigits(stats.productsCount)} detail="با پیشنهاد فروش فعال" />
      <StatTile label="دسته کالایی" value={toPersianDigits(stats.categoriesCount)} detail="فعال در کاتالوگ" />
      <StatTile label="برندها" value={toPersianDigits(stats.brandsCount)} detail="ثبت‌شده در پایگاه داده" />
      <StatTile label="تأمین‌کننده" value={toPersianDigits(stats.suppliersCount)} detail="فروشگاه فعال" />
    </div>
  );
}
