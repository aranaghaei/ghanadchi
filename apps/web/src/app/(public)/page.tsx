import type { Metadata } from "next";
import {
  AssuranceSection,
  CtaBand,
  FeaturedCategories,
  FeaturedProducts,
  HeroSection,
  SupplierSpotlight,
} from "./_components/HomeSections";
import { getServerCategories, getServerProducts, getServerSuppliers } from "@/lib/api/catalog";
import styles from "./home-page.module.css";

export const metadata: Metadata = {
  title: "قنادچی | بازار تخصصی خرید عمده مواد اولیه قنادی",
  description:
    "قنادچی، بازار تخصصی خرید عمده مواد اولیه قنادی و شیرینی‌پزی؛ جایی برای پیدا کردن کالا، مقایسه قیمت و ارتباط با تأمین‌کننده‌ها",
};

export default async function HomePage() {
  const [productsRes, categoriesRes, suppliersRes] = await Promise.allSettled([
    getServerProducts({ pageSize: 4, sort: "newest" }),
    getServerCategories(),
    getServerSuppliers(),
  ]);
  const products = productsRes.status === "fulfilled" ? productsRes.value.items : [];
  const categories = categoriesRes.status === "fulfilled" ? categoriesRes.value : [];
  const suppliers = suppliersRes.status === "fulfilled" ? suppliersRes.value.slice(0, 3) : [];

  return (
    <div className={styles.page}>
      <div className={styles.pageInner}>
        <HeroSection />
        <FeaturedCategories categories={categories} />
        <FeaturedProducts products={products} />
        <SupplierSpotlight suppliers={suppliers} />
        <AssuranceSection />
        <CtaBand />
      </div>
    </div>
  );
}
