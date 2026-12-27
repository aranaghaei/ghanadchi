import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { CheckoutClient } from "./_components/CheckoutClient";

export const metadata: Metadata = { title: "تسویه و پیش‌فاکتور" };

export default function CheckoutPage() {
  return (
    <div style={{ paddingBlock: "var(--space-6) var(--space-10)" }}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "سبد خرید", href: "/cart" }, { label: "نشانی و ارسال" }]} />
      <CheckoutClient />
    </div>
  );
}
