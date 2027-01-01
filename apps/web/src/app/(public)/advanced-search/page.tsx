import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { getServerBrands, getServerCategories, getServerSuppliers } from "@/lib/api/catalog";
import { AdvancedSearchClient } from "./_components/AdvancedSearchClient";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "جست‌وجوی پیشرفته" };

export default async function AdvancedSearchPage() {
  const [categoriesRes, brandsRes, suppliersRes] = await Promise.allSettled([
    getServerCategories(),
    getServerBrands(),
    getServerSuppliers(),
  ]);
  return (
    <div className={styles.pageWrap}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "جست‌وجوی پیشرفته" }]} />
        <PageTitle
          eyebrow="فیلتر دقیق کاتالوگ"
          title="جست‌وجوی پیشرفته کالاها"
          description="با ترکیب دسته، برند، تأمین‌کننده، بازه قیمت و ویژگی‌های محصول، کالای مناسب کسب‌وکار خود را بیابید."
        />
      </div>
      <AdvancedSearchClient
        categories={categoriesRes.status === "fulfilled" ? categoriesRes.value : []}
        brands={brandsRes.status === "fulfilled" ? brandsRes.value : []}
        suppliers={suppliersRes.status === "fulfilled" ? suppliersRes.value : []}
      />
    </div>
  );
}
