import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AssuranceSection,
  CtaBand,
  FeaturedCategories,
  FeaturedProducts,
  HeroSection,
  SupplierSpotlight,
} from "./_components/HomeSections";
import { getServerCategories, getServerProducts, getServerSuppliers } from "@/lib/api/catalog-server";
import styles from "./home-page.module.css";

export const metadata: Metadata = {
  title: "قنادچی | بازار تخصصی خرید عمده مواد اولیه قنادی",
  description:
    "قنادچی، بازار تخصصی خرید عمده مواد اولیه قنادی و شیرینی‌پزی؛ جایی برای پیدا کردن کالا، مقایسه قیمت و ارتباط با تأمین‌کننده‌ها",
};

async function FeaturedProductsSection() {
  let products: Awaited<ReturnType<typeof getServerProducts>> | null = null;
  try {
    products = await getServerProducts({ pageSize: 4, sort: "newest" });
  } catch {
    products = null;
  }
  if (!products) {
    return (
      <section className={styles.section}>
        <div className={styles.infoPanel}>دریافت گزیده کالاها در حال حاضر ناموفق بود.</div>
      </section>
    );
  }
  return <FeaturedProducts products={products.items} />;
}

async function FeaturedCategoriesSection() {
  const categories = await getServerCategories().catch(() => []);
  return <FeaturedCategories categories={categories} />;
}

async function SupplierSpotlightSection() {
  const suppliers = (await getServerSuppliers().catch(() => [])).slice(0, 3);
  return <SupplierSpotlight suppliers={suppliers} />;
}

export default function HomePage() {
  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <HeroSection />
        <Suspense fallback={<section className={styles.section}><div className={styles.infoPanel}>در حال دریافت دسته‌ها…</div></section>}>
          <FeaturedCategoriesSection />
        </Suspense>
        <Suspense
          fallback={
            <section className={styles.section}>
              <div className={styles.infoPanel}>در حال دریافت گزیده کالاها…</div>
            </section>
          }
        >
          <FeaturedProductsSection />
        </Suspense>
        <Suspense fallback={<section className={styles.section}><div className={styles.infoPanel}>در حال دریافت تأمین‌کنندگان…</div></section>}>
          <SupplierSpotlightSection />
        </Suspense>
        <AssuranceSection />
        <CtaBand />
      </div>
    </div>
  );
}
