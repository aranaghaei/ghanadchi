import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { DemoNotice, PageTitle } from "@/components/ui/Surface";
import { SupplierDirectory } from "./_components/SupplierDirectory";

export const metadata: Metadata = { title: "تأمین‌کنندگان" };

export default function SuppliersPage() {
  return (
    <div
      style={{ maxWidth: "var(--container-max)", marginInline: "auto", padding: "var(--space-5) var(--space-4) var(--space-10)" }}
    >
      <div style={{ paddingBlockStart: "var(--space-3)" }}>
        <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "تأمین‌کنندگان" }]} />
        <PageTitle
          eyebrow="شبکه عرضه"
          title="تأمین‌کنندگان بازار قنادچی"
          description="واردکنندگان، تولیدکنندگان و عمده‌فروشان مواد اولیه و ملزومات قنادی را بر اساس شهر و وضعیت تأیید بررسی کنید."
          action={<DemoNotice />}
        />
      </div>
      <SupplierDirectory />
    </div>
  );
}
