"use client";

import Link from "next/link";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";
import { findProduct } from "@/lib/mock/catalog";
import { useDemoStore } from "@/lib/state/demo-store";
import styles from "@/components/workspace/workspace.module.css";

export function FavoritesClient() {
  const { favorites } = useDemoStore();
  const products = favorites
    .map((slug) => findProduct(slug))
    .filter((item): item is NonNullable<typeof item> => item !== undefined);

  if (products.length === 0) {
    return (
      <div className={styles.panel}>
        <EmptyState
          icon="♡"
          title="فهرست علاقه‌مندی‌ها خالی است"
          description="از کارت هر کالا در کاتالوگ، دکمه قلب را انتخاب کنید تا کالا در این فهرست محلی ذخیره شود."
          action={<Link href="/products" className={buttonClasses("primary", "sm")}>مراجعه به کاتالوگ</Link>}
        />
      </div>
    );
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>کالاهای نشان‌شده</h2>
          <p className={styles.panelSubtitle}>این فهرست فقط در مرورگر شما ذخیره می‌شود و با حساب کاربری همگام‌سازی نمی‌شود.</p>
        </div>
      </div>
      <div style={{ display: "grid", gap: "var(--space-4)", gridTemplateColumns: "repeat(auto-fill, minmax(min(15rem, 100%), 1fr))" }}>
        {products.map((product) => <ProductCard key={product.slug} product={product} />)}
      </div>
    </section>
  );
}
