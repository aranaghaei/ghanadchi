import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { LoadingState } from "@/components/ui/Feedback";
import type { PublicSupplier } from "@/lib/api/catalog";
import { getServerSuppliers } from "@/lib/api/catalog-server";
import { SupplierDirectory } from "./_components/SupplierDirectory";

export const metadata: Metadata = { title: "تأمین‌کنندگان" };

export default function SuppliersPage() {
  return (
    <div style={{ maxWidth: "var(--container-max)", marginInline: "auto", padding: "var(--space-5) var(--space-4) var(--space-10)" }}>
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "تأمین‌کنندگان" }]} />
        <PageTitle
          eyebrow="شبکه عرضه"
          title="تأمین‌کنندگان بازار قنادچی"
          description="فروشگاه‌های فعال ثبت‌شده در قنادچی را بر اساس شهر، نوع فعالیت و تعداد کالا بررسی کنید."
        />
      </div>
      <Suspense fallback={<LoadingState label="در حال بارگذاری تأمین‌کنندگان..." />}>
        <SuppliersPageContent />
      </Suspense>
    </div>
  );
}

async function SuppliersPageContent() {
  let suppliers: PublicSupplier[] = [];
  try { suppliers = await getServerSuppliers(); } catch { /* empty state */ }
  return <SupplierDirectory suppliers={suppliers} />;
}
