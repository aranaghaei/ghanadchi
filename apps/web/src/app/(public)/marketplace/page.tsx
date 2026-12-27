import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle, StatTile } from "@/components/ui/Surface";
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
        <div className={styles.metricRow}>
          <StatTile label="دسته کالایی" value="۸ دسته" detail="مواد اولیه تا بسته‌بندی" />
          <StatTile label="نمونه کالا" value="۱۲ کالا" detail="داده نمایشی کاتالوگ" />
          <StatTile label="تأمین‌کننده نمونه" value="۵ تأمین‌کننده" detail="در شهرهای مختلف ایران" />
          <StatTile label="نوع فضای کاری" value="۳ نقش" detail="خریدار، تأمین‌کننده، مدیر" />
        </div>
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
