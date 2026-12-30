import type { Metadata } from "next";
import {
  AssuranceSection,
  CtaBand,
  FeaturedCategories,
  FeaturedProducts,
  HeroSection,
  SupplierSpotlight,
} from "./_components/HomeSections";
import styles from "./home-page.module.css";

export const metadata: Metadata = {
  title: "قنادچی | بازار تخصصی خرید عمده مواد اولیه قنادی",
  description:
    "قنادچی، بازار تخصصی خرید عمده مواد اولیه قنادی و شیرینی‌پزی؛ جایی برای پیدا کردن کالا، مقایسه قیمت و ارتباط با تأمین‌کننده‌ها.",
};

export default function HomePage() {
  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <HeroSection />
        <FeaturedCategories />
        <FeaturedProducts />
        <SupplierSpotlight />
        <AssuranceSection />
        <CtaBand />
      </div>
    </div>
  );
}
