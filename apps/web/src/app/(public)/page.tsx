import type { Metadata } from "next";
import {
  BenefitsSection,
  CtaBand,
  FeaturedCategories,
  FeaturedProducts,
  HeroSection,
  SupplierSpotlight,
} from "./_components/HomeSections";
import styles from "./home-page.module.css";

export const metadata: Metadata = {
  title: "قنادچی | بازار تخصصی تأمین مواد قنادی و نانوایی",
  description:
    "خرید عمده مواد اولیه قنادی و نانوایی از تأمین‌کنندگان منتخب، با قیمت پله‌ای شفاف و تجربه‌ای حرفه‌ای.",
};

export default function HomePage() {
  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <HeroSection />
        <FeaturedCategories />
        <FeaturedProducts />
        <SupplierSpotlight />
        <BenefitsSection />
        <CtaBand />
      </div>
    </div>
  );
}
