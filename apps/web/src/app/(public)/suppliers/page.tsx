import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { PageTitle } from "@/components/ui/Surface";
import { getServerSuppliers, type PublicSupplier } from "@/lib/api/catalog";
import { SupplierDirectory } from "./_components/SupplierDirectory";

export const metadata: Metadata = { title: "تأمین‌کنندگان" };

export default async function SuppliersPage() {
  let suppliers: PublicSupplier[] = [];
  try { suppliers = await getServerSuppliers(); } catch { /* empty state */ }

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
      <SupplierDirectory suppliers={suppliers} />
    </div>
  );
}
