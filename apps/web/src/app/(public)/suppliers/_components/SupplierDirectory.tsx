"use client";

import { useMemo, useState } from "react";
import { SupplierCard } from "@/components/marketplace/EntityCards";
import { EmptyState } from "@/components/ui/Feedback";
import { Input, Select } from "@/components/ui/Form";
import { DEMO_SUPPLIERS } from "@/lib/mock/catalog";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

export function SupplierDirectory() {
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("all");
  const [onlyVerified, setOnlyVerified] = useState(false);
  const cities = Array.from(new Set(DEMO_SUPPLIERS.map((supplier) => supplier.city)));

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return DEMO_SUPPLIERS.filter((supplier) => {
      if (city !== "all" && supplier.city !== city) return false;
      if (onlyVerified && !supplier.verified) return false;
      if (!normalized) return true;
      return `${supplier.name} ${supplier.city} ${supplier.businessType} ${supplier.specialties.join(" ")}`
        .toLowerCase()
        .includes(normalized);
    });
  }, [query, city, onlyVerified]);

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.toolbarFields}>
          <label htmlFor="supplier-query" className="sr-only">جست‌وجوی تأمین‌کننده</label>
          <Input
            id="supplier-query"
            type="search"
            placeholder="نام تأمین‌کننده یا تخصص..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            style={{ minWidth: "min(16rem, 100%)" }}
          />
          <label htmlFor="supplier-city" className="sr-only">فیلتر شهر</label>
          <Select id="supplier-city" value={city} onChange={(event) => setCity(event.target.value)}>
            <option value="all">همه شهرها</option>
            {cities.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "var(--text-sm)" }}>
            <input
              type="checkbox"
              checked={onlyVerified}
              onChange={(event) => setOnlyVerified(event.target.checked)}
              style={{ accentColor: "var(--brand)" }}
            />
            فقط تأییدشده‌ها
          </label>
        </div>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          {toPersianDigits(visible.length)} تأمین‌کننده
        </span>
      </div>

      {visible.length === 0 ? (
        <EmptyState title="تأمین‌کننده‌ای با این شرایط یافت نشد" />
      ) : (
        <div className={styles.cardGrid}>
          {visible.map((supplier) => <SupplierCard key={supplier.slug} supplier={supplier} showPhone />)}
        </div>
      )}
    </div>
  );
}
