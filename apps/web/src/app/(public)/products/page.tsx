import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import { LoadingState } from "@/components/ui/Feedback";
import { ProductCatalogClient } from "./_components/ProductCatalogClient";

export const metadata: Metadata = { title: "محصولات عمده" };

export default function ProductsPage() {
  return (
    <div style={{ maxWidth: "var(--container-max)", marginInline: "auto", paddingInline: "var(--space-4)" }}>
      <div style={{ paddingBlockStart: "var(--space-5)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "محصولات" }]} />
        <PageTitle
          eyebrow="کاتالوگ بازار"
          title="همه محصولات عمده"
          description="کالاها را بر اساس دسته، برند، تأمین‌کننده و وضعیت موجودی فیلتر کنید و پیش از خرید مقایسه نمایید."
          action={<DemoNotice />}
        />
      </div>
      <Suspense fallback={<LoadingState label="در حال آماده‌سازی کاتالوگ..." />}>
        <ProductCatalogClient />
      </Suspense>
    </div>
  );
}
