"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { DEMO_PRODUCTS } from "@/lib/mock/catalog";
import { apiRequest } from "@/lib/api/client";
import { useEffect } from "react";
import { formatIranianPhone, formatToman, toLatinDigits, toPersianDigits } from "@/lib/format/persian";
import { isValidIranianMobile, normalizeMobile } from "@/lib/validation/iranian";

const LOCAL_ONLY = "سرویس ذخیره‌سازی تأمین‌کننده متصل نیست؛ هیچ کالا، قیمت یا موجودی‌ای ذخیره یا ارسال نشد.";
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
      .then((result) => { const roots = Array.isArray(result) ? result : result.items ?? result.categories ?? []; const items: CategoryOption[] = []; const flatten = (nodes: CategoryOption[]) => nodes.forEach((node) => { items.push(node); if (node.children?.length) flatten(node.children); }); flatten(roots); if (!cancelled) { setCategories(items.filter((item) => item.id && item.name)); setCategory(items.find((item) => item.id)?.id ?? ""); } })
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

export function WholesaleTierCalculator() {
  const [basePrice, setBasePrice] = useState("650000");
  const [tiers, setTiers] = useState<Array<{ minQuantity: number; discount: number }>>([
    { minQuantity: 10, discount: 6 },
    { minQuantity: 25, discount: 12 },
    { minQuantity: 50, discount: 18 },
  ]);
  const [minQ, setMinQ] = useState("");
  const [discount, setDiscount] = useState("");
  const [error, setError] = useState<string | null>(null);

  const base = Number(basePrice) || 0;
  const addTier = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const quantity = Number(minQ);
    const percent = Number(discount);
    if (!Number.isInteger(quantity) || quantity < 1) return setError("حداقل تعداد پله باید عددی صحیح و بزرگ‌تر از صفر باشد.");
    if (percent < 0 || percent > 90) return setError("درصد تخفیف باید بین ۰ و ۹۰ باشد.");
    if (tiers.some((tier) => tier.minQuantity === quantity)) return setError("پله‌ای با این حداقل تعداد قبلاً تعریف شده است.");
    setError(null);
    setTiers((current) => [...current, { minQuantity: quantity, discount: percent }].sort((a, b) => a.minQuantity - b.minQuantity));
    setMinQ("");
    setDiscount("");
  };

  const computed = useMemo(
    () => tiers.map((tier) => ({ ...tier, unitPrice: Math.round(base * (1 - tier.discount / 100)) })),
    [base, tiers],
  );

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>محاسبه‌گر پله‌های قیمتی عمده</h2>
        <p className={styles.panelSubtitle}>پیش‌نمایش محاسبات محلی است و جایگزین تعیین رسمی قیمت در سرویس فروشگاه نیست.</p>
      </div>
      <Field label="قیمت پایه هر واحد (تومان)" htmlFor="tier-base">
        <Input id="tier-base" inputMode="numeric" type="number" min={0} value={basePrice} onChange={(event) => setBasePrice(event.target.value)} />
      </Field>
      <div style={{ overflowX: "auto", marginBlockStart: "var(--space-4)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "26rem" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-strong)" }}>
              <th scope="col" style={{ padding: "0.6rem", textAlign: "start" }}>از تعداد</th>
              <th scope="col" style={{ padding: "0.6rem", textAlign: "start" }}>تخفیف</th>
              <th scope="col" style={{ padding: "0.6rem", textAlign: "start" }}>قیمت واحد</th>
              <th scope="col" style={{ padding: "0.6rem", textAlign: "start" }}>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {computed.map((tier) => (
              <tr key={tier.minQuantity} style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "0.6rem" }}>{toPersianDigits(tier.minQuantity)} واحد</td>
                <td style={{ padding: "0.6rem" }}>{toPersianDigits(tier.discount)}٪</td>
                <td style={{ padding: "0.6rem" }}><strong>{formatToman(tier.unitPrice)}</strong></td>
                <td style={{ padding: "0.6rem" }}>
                  <button
                    type="button"
                    onClick={() => setTiers((current) => current.filter((item) => item.minQuantity !== tier.minQuantity))}
                    style={{ color: "var(--danger)", fontSize: "var(--text-xs)", fontWeight: 700 }}
                  >
                    حذف
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form onSubmit={addTier} className={styles.formGrid} style={{ marginBlockStart: "var(--space-4)" }} noValidate>
        <Field label="حداقل تعداد پله" htmlFor="tier-min">
          <Input id="tier-min" inputMode="numeric" type="number" min={1} value={minQ} onChange={(event) => setMinQ(event.target.value)} placeholder="مثلاً ۱۰۰" />
        </Field>
        <Field label="درصد تخفیف" htmlFor="tier-discount">
          <Input id="tier-discount" inputMode="numeric" type="number" min={0} max={90} value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="مثلاً ۲۰" />
        </Field>
        <div style={{ gridColumn: "1 / -1" }}>
          {error && <Alert tone="danger">{error}</Alert>}
          <Button type="submit" size="sm" variant="secondary">افزودن پله به جدول محلی</Button>
        </div>
      </form>
    </div>
  );
}

export function StockAdjustmentTool() {
  const [slug, setSlug] = useState<string>(DEMO_PRODUCTS[0]?.slug ?? "");
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("ورود کالا از تولید");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const product = DEMO_PRODUCTS.find((item) => item.slug === slug);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPreview(null);
    if (!product) return setError("کالایی انتخاب نشده است.");
    const change = Number(delta);
    if (!Number.isInteger(change) || change === 0) return setError("تغییر موجودی باید عددی صحیح و غیرصفر باشد.");
    if (product.stockQuantity + change < 0) return setError("موجودی نهایی نمی‌تواند منفی شود.");
    setError(null);
    setPreview(
      `برای «${product.title}» تغییر ${change > 0 ? "+" : ""}${toPersianDigits(change)} ${product.unit} با علت «${reason}» اعتبارسنجی شد؛ موجودی نمایشی ${toPersianDigits(product.stockQuantity)} به ${toPersianDigits(product.stockQuantity + change)} ${product.unit} می‌رسد، اما ثبت نمی‌شود.`,
    );
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>تنظیم و کارشناسی موجودی</h2>
        <p className={styles.panelSubtitle}>محاسبه تغییر موجودی پیش از اتصال سرویس انبار</p>
      </div>
      <div className={styles.formGrid}>
        <Field label="کالا" htmlFor="stock-product">
          <Select id="stock-product" value={slug} onChange={(event) => setSlug(event.target.value)}>
            {DEMO_PRODUCTS.map((item) => (
              <option key={item.slug} value={item.slug}>{item.title} (موجودی نمونه: {item.stockQuantity} {item.unit})</option>
            ))}
          </Select>
        </Field>
        <Field label="تغییر موجودی (مثبت یا منفی)" htmlFor="stock-delta" required>
          <Input id="stock-delta" inputMode="numeric" type="number" value={delta} onChange={(event) => setDelta(event.target.value)} placeholder="مثلاً ۲۵ یا -۵" />
        </Field>
        <Field label="علت تغییر" htmlFor="stock-reason">
          <Select id="stock-reason" value={reason} onChange={(event) => setReason(event.target.value)}>
            <option>ورود کالا از تولید</option>
            <option>فروش و ارسال</option>
            <option>کسر ضایعات و تاریخ مصرف</option>
            <option>اصلاح شمارش انبار</option>
          </Select>
        </Field>
      </div>
      {error && <div style={{ marginBlockStart: "var(--space-4)" }}><Alert tone="danger">{error}</Alert></div>}
      {preview && <div style={{ marginBlockStart: "var(--space-4)" }}><Alert tone="warning" title="پیش‌نمایش محلی">{preview}</Alert></div>}
      <div className={styles.actionRow}><Button type="submit" size="sm">بررسی تغییر موجودی</Button></div>
    </form>
  );
}

export function BulkCsvPreview() {
  const [csv, setCsv] = useState("نام کالا,واحد,قیمت پایه,حداقل سفارش\nشکلات تلخ ۷۰٪,کیلوگرم,۶۵۰۰۰۰,۵\nپودر کاکائو,کیلوگرم,۴۸۰۰۰۰,۱۰");

  const rows = useMemo(() => {
    return toLatinDigits(csv)
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(",").map((cell) => cell.trim()))
      .filter((cells) => cells.length >= 4);
  }, [csv]);

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>پیش‌نمایش ورود گروهی کالا</h2>
        <p className={styles.panelSubtitle}>متن جدولی را برای بررسی ساختار وارد کنید؛ هیچ فایلی بارگذاری یا ذخیره نمی‌شود.</p>
      </div>
      <Field label="داده جدولی نمونه (جدا شده با ویرگول)" htmlFor="bulk-csv">
        <Textarea id="bulk-csv" rows={6} value={csv} onChange={(event) => setCsv(event.target.value)} dir="ltr" style={{ fontFamily: "monospace", fontSize: "var(--text-xs)" }} />
      </Field>
      <div style={{ overflowX: "auto", marginBlockStart: "var(--space-4)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "28rem" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-strong)" }}>
              {["ردیف", "نام کالا", "واحد", "قیمت پایه", "حداقل سفارش", "بررسی قالب"].map((heading) => (
                <th key={heading} scope="col" style={{ padding: "0.6rem", textAlign: "start" }}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(1).map((cells, index) => {
              const valid = Number(cells[2]) > 0 && Number(cells[3]) > 0;
              return (
                <tr key={index} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "0.6rem" }}>{toPersianDigits(index + 1)}</td>
                  <td style={{ padding: "0.6rem" }}>{cells[0]}</td>
                  <td style={{ padding: "0.6rem" }}>{cells[1]}</td>
                  <td style={{ padding: "0.6rem" }}>{formatToman(Number(cells[2]) || 0)}</td>
                  <td style={{ padding: "0.6rem" }}>{toPersianDigits(Number(cells[3]) || 0)}</td>
                  <td style={{ padding: "0.6rem", color: valid ? "var(--success)" : "var(--danger)", fontWeight: 700 }}>
                    {valid ? "قالب معتبر" : "نیاز به اصلاح"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={{ marginBlockStart: "var(--space-4)" }}>
        <Alert tone="warning" title="ورود گروهی غیرفعال است">
          {toPersianDigits(Math.max(0, rows.length - 1))} ردیف برای پیش‌نمایش بررسی شد. سرویس وارد کردن گروهی کالا هنوز متصل نیست و هیچ رکوردی ایجاد نشد.
        </Alert>
      </div>
    </div>
  );
}

export function StoreSettingsForm() {
  const [shopName, setShopName] = useState("خانه کاکائو تهران");
  const [contactName, setContactName] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("تهران");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setChecked(false);
    if (shopName.trim().length < 3) return setError("نام فروشگاه را وارد کنید.");
    if (!isValidIranianMobile(mobile)) return setError("شماره تماس فروشگاه معتبر ایرانی وارد کنید.");
    if (city.trim().length < 2) return setError("شهر فعالیت را وارد کنید.");
    setError(null);
    setChecked(true);
    setMobile(formatIranianPhone(normalizeMobile(mobile)));
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}><h2 className={styles.panelTitle}>تنظیمات نمایشی فروشگاه</h2></div>
      {error && <Alert tone="danger">{error}</Alert>}
      {checked && <Alert tone="warning" title="تغییری ذخیره نشد">{LOCAL_ONLY}</Alert>}
      <div className={styles.formGrid}>
        <Field label="نام فروشگاه" htmlFor="store-name" required>
          <Input id="store-name" value={shopName} onChange={(event) => setShopName(event.target.value)} />
        </Field>
        <Field label="مسئول ارتباط" htmlFor="store-contact">
          <Input id="store-contact" value={contactName} onChange={(event) => setContactName(event.target.value)} />
        </Field>
        <Field label="شماره تماس" htmlFor="store-mobile" required hint="۰۹۱۲۳۴۵۶۷۸۹">
          <Input id="store-mobile" type="tel" inputMode="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="۰۹۱۲۳۴۵۶۷۸۹" />
        </Field>
        <Field label="شهر فعالیت" htmlFor="store-city" required>
          <Input id="store-city" value={city} onChange={(event) => setCity(event.target.value)} />
        </Field>
        <div style={{ gridColumn: "1 / -1" }}>
          <Field label="توضیح فعالیت فروشگاه" htmlFor="store-description">
            <Textarea id="store-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="تخصص، ظرفیت تأمین و شرایط همکاری..." />
          </Field>
        </div>
      </div>
      <div className={styles.actionRow}><Button type="submit" variant="accent">بررسی تنظیمات فروشگاه</Button></div>
    </form>
  );
}
