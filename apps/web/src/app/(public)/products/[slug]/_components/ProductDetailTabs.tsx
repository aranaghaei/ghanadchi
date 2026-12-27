"use client";

import { useState } from "react";
import { Tabs } from "@/components/ui/Navigation";
import { SpecificationList } from "@/components/marketplace/ProductParts";
import type { DemoProduct } from "@/lib/mock/catalog";
import { findSupplier } from "@/lib/mock/catalog";
import styles from "../product-details-page.module.css";

export function ProductDetailTabs({ product }: { product: DemoProduct }) {
  const [active, setActive] = useState("specs");

  return (
    <div className={styles.tabsPanel}>
      <Tabs
        tabs={[
          { id: "specs", label: "مشخصات فنی" },
          { id: "description", label: "توضیحات و کاربرد" },
          { id: "supplier", label: "اطلاعات تأمین‌کننده" },
        ]}
        active={active}
        onChange={setActive}
      />
      <div className={styles.tabContent} role="tabpanel">
        {active === "specs" && <SpecificationList attributes={product.specifications} />}
        {active === "description" && (
          <div>
            <p>{product.description}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBlockStart: "var(--space-4)" }}>
              {product.tags.map((tag) => (
                <span key={tag} style={{ padding: "0.2rem 0.65rem", borderRadius: "var(--radius-pill)", background: "var(--surface-muted)", fontSize: "var(--text-xs)" }}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
        {active === "supplier" && (
          <div className={styles.supplierRow}>
            <div>
              <strong>{product.supplierName}</strong>
              <p style={{ color: "var(--foreground-muted)", marginBlockStart: "var(--space-1)" }}>
                تأمین‌کننده این کالا در بازار قنادچی · شهر {findSupplier(product.supplierSlug)?.city ?? "ایران"} (داده نمایشی)
              </p>
            </div>
            <a href={`/suppliers/${product.supplierSlug}`} style={{ color: "var(--brand)", fontWeight: 800 }}>
              مشاهده پروفایل تأمین‌کننده ←
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
