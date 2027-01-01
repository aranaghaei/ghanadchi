"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { apiRequest, ApiError } from "@/lib/api/client";
import { fetchAllProductSlugs, type PublicProduct } from "@/lib/api/catalog";
import { useDemoStore } from "@/lib/state/demo-store";
import styles from "@/components/workspace/workspace.module.css";

export function FavoritesClient() {
  const { favorites, refreshSaved, savedReady } = useDemoStore();
  const favoritesRef = useRef(favorites);
  useEffect(() => { favoritesRef.current = favorites; });
  const favoritesKey = favorites.join(",");
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [trackedKey, setTrackedKey] = useState(favoritesKey + (savedReady ? ":ready" : ""));
  const currentKey = favoritesKey + (savedReady ? ":ready" : "");
  if (trackedKey !== currentKey) {
    setTrackedKey(currentKey);
    if (savedReady) { setLoading(true); setError(null); }
  }

  useEffect(() => { void refreshSaved(); }, [refreshSaved]);

  useEffect(() => {
    if (!savedReady) return;
    let active = true;
    const load = async () => {
      try {
        const result = await apiRequest<{ items: PublicProduct[]; slugs: string[] }>("/buyer/favorites");
        if (active) setProducts(result.items);
      } catch (cause) {
        if (!(cause instanceof ApiError) || cause.status !== 401) {
          if (active) setError(cause instanceof Error ? cause.message : "دریافت علاقه‌مندی‌ها ناموفق بود.");
        } else {
          // Guest: show the locally saved favorites from the public catalog.
          try {
            const catalog = await fetchAllProductSlugs();
            if (active) setProducts(catalog.filter((item) => favoritesRef.current.includes(item.slug)));
          } catch { /* empty */ }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [favoritesKey, savedReady]);

  const visible = products.filter((item) => favorites.includes(item.slug));

  if (loading && visible.length === 0) {
    return <section className={styles.panel}><LoadingState label="در حال دریافت علاقه‌مندی‌ها..." /></section>;
  }

  if (error) {
    return <section className={styles.panel}><Alert tone="danger">{error}</Alert></section>;
  }

  if (visible.length === 0) {
    return (
      <div className={styles.panel}>
        <EmptyState
          icon="♡"
          title="فهرست علاقه‌مندی‌ها خالی است"
          description="از کارت هر کالا در کاتالوگ، دکمه قلب را انتخاب کنید تا کالا در فهرست علاقه‌مندی‌های حساب شما ذخیره شود."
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
          <p className={styles.panelSubtitle}>این کالاها در حساب کاربری شما ذخیره شده‌اند و پس از ورود مجدد نیز باقی می‌مانند.</p>
        </div>
      </div>
      <div style={{ display: "grid", gap: "var(--space-4)", gridTemplateColumns: "repeat(auto-fill, minmax(min(15rem, 100%), 1fr))" }}>
        {visible.map((product) => <ProductCard key={product.slug} product={product} />)}
      </div>
    </section>
  );
}
