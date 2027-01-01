"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { apiRequest } from "@/lib/api/client";
import styles from "@/components/workspace/workspace.module.css";

const UNIT_OPTIONS = [
  ["KILOGRAM", "کیلوگرم"], ["GRAM", "گرم"], ["PIECE", "عدد"], ["SET", "مجموعه"],
  ["LITER", "لیتر"], ["CARTON", "کارتن"], ["BOX", "جعبه"], ["PACK", "بسته"],
] as const;

type CategoryOption = { id: string; name: string; slug: string; parentId?: string | null; children?: CategoryOption[] };
type CategoryResponse = CategoryOption[] | { items?: CategoryOption[]; categories?: CategoryOption[] };
type ProductCreateResponse = { message?: string };

export function ProductEditorForm({ onCreated }: { onCreated?: () => void } = {}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [unit, setUnit] = useState<(typeof UNIT_OPTIONS)[number][0]>("KILOGRAM");
  const [basePrice, setBasePrice] = useState("");
  const [moq, setMoq] = useState("");
  const [stock, setStock] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiRequest<CategoryResponse>("/catalog/categories")
      .then((result) => {
        const roots = Array.isArray(result) ? result : result.items ?? result.categories ?? [];
        const items: CategoryOption[] = [];
        const flatten = (nodes: CategoryOption[]) => nodes.forEach((node) => { items.push(node); if (node.children?.length) flatten(node.children); });
        flatten(roots);
        if (!cancelled) {
          setCategories(items.filter((item) => item.id && item.name));
          setCategory(items.find((item) => item.id)?.id ?? "");
        }
      })
      .catch(() => { if (!cancelled) setError("دریافت دسته‌بندی‌ها از سرویس ناموفق بود."); })
      .finally(() => { if (!cancelled) setCategoriesLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setSuccess(null);
    if (title.trim().length < 3) return setError("نام کالا باید حداقل ۳ کاراکتر باشد.");
    if (!category) return setError("یک دسته‌بندی فعال انتخاب کنید.");
    if (!basePrice || !Number.isSafeInteger(Number(basePrice)) || Number(basePrice) <= 0) return setError("قیمت پایه را به تومان و به‌صورت عدد صحیح وارد کنید.");
    if (!moq || Number(moq) <= 0) return setError("حداقل سفارش باید بیشتر از صفر باشد.");
    if (stock === "" || Number(stock) < 0) return setError("موجودی نمی‌تواند منفی باشد.");
    setSaving(true);
    try {
      const result = await apiRequest<ProductCreateResponse>("/seller/products", { method: "POST", body: JSON.stringify({ name: title.trim(), categoryId: category, unit, priceToman: String(Math.round(Number(basePrice))), minimumQuantity: moq, stockQuantity: stock, shortDescription: description.trim() || undefined }) });
      setSuccess(result.message ?? "کالا در دیتابیس ثبت شد و برای بررسی در وضعیت پیش‌نویس قرار گرفت.");
      setTitle(""); setBasePrice(""); setMoq(""); setStock(""); setDescription("");
      onCreated?.();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ثبت کالا ناموفق بود."); }
    finally { setSaving(false); }
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}><h2 className={styles.panelTitle}>ثبت کالای جدید</h2><p className={styles.panelSubtitle}>کالا، پیشنهاد فروش و موجودی اولیه در یک تراکنش دیتابیس ثبت می‌شوند؛ محصول و پیشنهاد تا تأیید مدیر در پیش‌نویس می‌مانند.</p></div>
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success" title="ثبت موفق">{success}</Alert>}
      <div className={styles.formGrid}>
        <Field label="نام کالا" htmlFor="sprod-title" required><Input id="sprod-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً شکلات کوپرتور تلخ ۷۰٪" /></Field>
        <Field label="دسته‌بندی فعال" htmlFor="sprod-category" required><Select id="sprod-category" value={category} disabled={categoriesLoading || categories.length === 0} onChange={(event) => setCategory(event.target.value)}><option value="">{categoriesLoading ? "در حال دریافت دسته‌ها…" : "انتخاب دسته‌بندی"}</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></Field>
        <Field label="واحد اندازه‌گیری" htmlFor="sprod-unit" required><Select id="sprod-unit" value={unit} onChange={(event) => setUnit(event.target.value as typeof unit)}>{UNIT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
        <Field label="قیمت پایه (تومان)" htmlFor="sprod-price" required><Input id="sprod-price" inputMode="numeric" type="number" min={1} step={1} value={basePrice} onChange={(event) => setBasePrice(event.target.value)} /></Field>
        <Field label={`حداقل سفارش (${UNIT_OPTIONS.find(([value]) => value === unit)?.[1] ?? "واحد"})`} htmlFor="sprod-moq" required><Input id="sprod-moq" inputMode="decimal" type="number" min={0.001} step="0.001" value={moq} onChange={(event) => setMoq(event.target.value)} /></Field>
        <Field label={`موجودی اولیه (${UNIT_OPTIONS.find(([value]) => value === unit)?.[1] ?? "واحد"})`} htmlFor="sprod-stock" required><Input id="sprod-stock" inputMode="decimal" type="number" min={0} step="0.001" value={stock} onChange={(event) => setStock(event.target.value)} /></Field>
        <div style={{ gridColumn: "1 / -1" }}><Field label="توضیح کوتاه (اختیاری)" htmlFor="sprod-description"><Textarea id="sprod-description" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="مشخصات یا کاربرد محصول" /></Field></div>
      </div>
      <div className={styles.actionRow}><Button type="submit" variant="accent" disabled={saving || categoriesLoading || categories.length === 0}>{saving ? "در حال ثبت…" : "ثبت کالا در دیتابیس"}</Button></div>
    </form>
  );
}
