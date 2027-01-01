import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { LoadingState } from "@/components/ui/Feedback";
import { getServerCategories } from "@/lib/api/catalog-server";
import { ProductCatalogClient } from "./_components/ProductCatalogClient";

export const metadata: Metadata = { title: "محصولات" };
export default function ProductsPage() {
  return (
    <div style={{ maxWidth: "var(--container-max)", marginInline: "auto", paddingInline: "var(--space-4)" }}>
      <div style={{ paddingBlockStart: "var(--space-5)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "محصولات" }]} />
        <PageTitle
          eyebrow="کاتالوگ عمده‌فروشی"
          title="محصولات"
          description="محصولات فعال با قیمت و موجودی واقعی از API دریافت می‌شوند."
        />
      </div>
      <Suspense fallback={<LoadingState label="در حال بارگذاری کاتالوگ..." />}>
        <ProductsPageContent />
      </Suspense>
    </div>
  );
}

async function ProductsPageContent() {
  const categories = await getServerCategories().catch(() => []);
  return <ProductCatalogClient categories={categories} />;
}
