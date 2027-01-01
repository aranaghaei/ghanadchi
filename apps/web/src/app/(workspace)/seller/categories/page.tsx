"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, LoadingState } from "@/components/ui/Feedback";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError } from "@/lib/api/client";
import { listSellerCategories, type SellerCategoryNode } from "@/lib/api/seller";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../_components/seller.module.css";

type FlatCategory = { id: string; name: string; slug: string; parentName: string; products: number; children: number; depth: number };

function flatten(nodes: SellerCategoryNode[], parentName = "", depth = 0, out: FlatCategory[] = []): FlatCategory[] {
  for (const node of nodes) {
    out.push({
      id: node.id, name: node.name, slug: node.slug, parentName,
      products: node._count?.products ?? 0, children: node._count?.children ?? node.children?.length ?? 0, depth,
    });
    if (node.children?.length) flatten(node.children, node.name, depth + 1, out);
  }
  return out;
}

export default function SellerCategoriesPage() {
  const [items, setItems] = useState<FlatCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await listSellerCategories();
      setItems(flatten(Array.isArray(result) ? result : []));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "دریافت دسته‌بندی‌ها ناموفق بود.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <main className={styles.page}>
      <PageTitle
        eyebrow="فضای تأمین‌کننده · کاتالوگ"
        title="دسته‌بندی کالاها"
        description="دسته‌بندی‌های فعال پلتفرم که می‌توانید برای کالاهای خود انتخاب کنید. هر کالا در ویرایش محصول به یک دسته اصلی متصل می‌شود."
        action={<Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); void load(); }}>به‌روزرسانی</Button>}
      />

      {error && <Alert tone="danger" title="بارگذاری ناموفق">{error}</Alert>}
      {loading && items.length === 0 && !error && <LoadingState label="در حال دریافت دسته‌بندی‌ها…" />}
      {!loading && !error && items.length === 0 && <EmptyState title="دسته‌بندی فعالی وجود ندارد" description="برای تعریف دسته‌بندی با مدیریت پلتفرم تماس بگیرید." />}

      {items.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>دسته‌بندی</th><th>دسته والد</th><th className={styles.numeric}>تعداد کالا</th><th className={styles.numeric}>زیرشاخه</th><th>وضعیت</th><th>عملیات</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={{ paddingInlineStart: `${0.8 + item.depth * 1.2}rem` }}>{item.name}</td>
                  <td>{item.parentName || "—"}</td>
                  <td className={styles.numeric}>{toPersianDigits(item.products)}</td>
                  <td className={styles.numeric}>{toPersianDigits(item.children)}</td>
                  <td><Badge tone="success">فعال</Badge></td>
                  <td><Link href="/seller/products" className={styles.meta}>انتخاب در محصولات</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
