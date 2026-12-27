import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Navigation";
import { CartClient } from "./_components/CartClient";

export const metadata: Metadata = { title: "سبد خرید" };

export default function CartPage() {
  return (
    <div style={{ paddingBlock: "var(--space-6) var(--space-10)" }}>
      <Breadcrumbs items={[{ label: "خانه", href: "/" }, { label: "سبد خرید" }]} />
      <CartClient />
    </div>
  );
}
