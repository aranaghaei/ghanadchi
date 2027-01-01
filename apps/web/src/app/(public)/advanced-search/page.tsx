import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { LoadingState } from "@/components/ui/Feedback";
import { getServerBrands, getServerCategories, getServerSuppliers } from "@/lib/api/catalog-server";
import { AdvancedSearchClient } from "./_components/AdvancedSearchClient";
import styles from "../public-pages.module.css";

export const metadata: Metadata = { title: "جست‌وجوی پیشرفته" };

export default function AdvancedSearchPage() {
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
      <Suspense fallback={<LoadingState label="در حال بارگذاری فیلترها..." />}>
        <AdvancedSearchPageContent />
      </Suspense>
    </div>
  );
}

async function AdvancedSearchPageContent() {
  const [categoriesRes, brandsRes, suppliersRes] = await Promise.allSettled([
    getServerCategories(),
    getServerBrands(),
    getServerSuppliers(),
  ]);
  return (
    <AdvancedSearchClient
      categories={categoriesRes.status === "fulfilled" ? categoriesRes.value : []}
      brands={brandsRes.status === "fulfilled" ? brandsRes.value : []}
      suppliers={suppliersRes.status === "fulfilled" ? suppliersRes.value : []}
    />
  );
}
