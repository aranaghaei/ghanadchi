"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyState, LoadingState, type BadgeTone } from "@/components/ui/Feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Alert, StatTile } from "@/components/ui/Surface";
import { API_BASE_URL, ApiError } from "@/lib/api/client";
import {
  bulkCreateSellerProducts, getSellerCompany, getSellerCustomers, getSellerProfile, getSellerRevenueReport,
  getSellerSalesReport, getSellerVerification, listSellerProducts, replaceSellerPriceTiers, submitSellerVerification,
  updateSellerCompany, updateSellerOffer, updateSellerStore, uploadSellerVerificationDocument,
  type BulkProductRow, type PriceTierInput, type SellerCustomersResponse, type SellerOffer, type SellerProfileResponse,
  type SellerRevenueReport, type SellerSalesReport,
} from "@/lib/api/seller";
import { formatJalaliDate, formatJalaliDateTime, formatToman, toLatinDigits, toPersianDigits } from "@/lib/format/persian";
import ws from "@/components/workspace/workspace.module.css";

function errorText(cause: unknown, fallback: string) {
  return cause instanceof ApiError || cause instanceof Error ? cause.message : fallback;
}
function rialToToman(value: string | null | undefined): number {
  if (!value) return 0;
  try { return Number(BigInt(value) / 10n); } catch { return 0; }
}

const TH = ({ children }: { children: React.ReactNode }) => <th style={{ textAlign: "start", padding: "0.5rem", borderBottom: "1px solid var(--border-strong)" }}>{children}</th>;
const TD = ({ children }: { children: React.ReactNode }) => <td style={{ padding: "0.5rem", borderBottom: "1px solid var(--border)" }}>{children}</td>;

// ---------------------------------------------------------------- MOQ manager
export function MoqManager() {
  const [offers, setOffers] = useState<SellerOffer[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await listSellerProducts();
      const items = result.items ?? [];
      setOffers(items);
      const initial: Record<string, string> = {};
      for (const offer of items) initial[offer.id] = offer.minimumQuantity;
      setValues(initial);
      setError(null);
    } catch (cause) {
      setError(errorText(cause, "دریافت کالاها ناموفق بود."));
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);

  const save = async (offer: SellerOffer) => {
    const value = (values[offer.id] ?? "").trim();
    if (!/^\d{1,9}(\.\d{1,3})?$/.test(value) || Number(value) <= 0) {
      setError("حداقل سفارش باید عددی بزرگ‌تر از صفر باشد (حداکثر ۳ رقم اعشار).");
      return;
    }
    setSavingId(offer.id); setError(null); setSuccess(null);
    try {
      await updateSellerOffer(offer.id, { minimumQuantity: value });
      setOffers((current) => current.map((item) => item.id === offer.id ? { ...item, minimumQuantity: value } : item));
      setSuccess(`حداقل سفارش «${offer.product.name}» ذخیره شد و هنگام افزودن به سبد و ثبت سفارش اعمال می‌شود.`);
    } catch (cause) {
      setError(errorText(cause, "ذخیره حداقل سفارش ناموفق بود."));
    } finally { setSavingId(null); }
  };

  if (loading) return <section className={ws.panel}><LoadingState label="در حال دریافت کالاها..." /></section>;
  if (offers.length === 0) return <section className={ws.panel}><EmptyState title="کالایی ثبت نشده است" description="ابتدا از بخش مدیریت محصولات، کالای خود را ثبت کنید." action={<Link href="/seller/products" style={{ color: "var(--brand)", fontWeight: 700 }}>مدیریت محصولات</Link>} /></section>;

  return (
    <section className={ws.panel}>
      <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>حداقل سفارش هر کالا</h2><p className={ws.panelSubtitle}>حداقل تعداد سفارش را ویرایش کنید. این مقدار روی سرور در سبد خرید و ثبت سفارش کنترل می‌شود.</p></div></div>
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "32rem" }}>
          <thead><tr><TH>کالا</TH><TH>واحد</TH><TH>موجودی کل</TH><TH>حداقل سفارش</TH><TH>عملیات</TH></tr></thead>
          <tbody>
            {offers.map((offer) => {
              const stock = offer.inventoryLevels.reduce((sum, level) => sum + Number(level.onHandQuantity), 0);
              return (
                <tr key={offer.id}>
                  <TD><strong>{offer.product.name}</strong><div style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{offer.product.status} · {offer.status}</div></TD>
                  <TD>{offer.product.baseUnit}</TD>
                  <TD>{toPersianDigits(Math.round(stock * 1000) / 1000)}</TD>
                  <TD><Input aria-label={`حداقل سفارش ${offer.product.name}`} inputMode="decimal" value={values[offer.id] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [offer.id]: event.target.value }))} style={{ maxWidth: "8rem" }} /></TD>
                  <TD><Button size="sm" loading={savingId === offer.id} onClick={() => void save(offer)}>ذخیره</Button></TD>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ----------------------------------------------------------- Pricing manager
type TierDraft = { minimumQuantity: string; maximumQuantity: string; unitPriceToman: string };

export function PricingManager() {
  const [offers, setOffers] = useState<SellerOffer[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [rows, setRows] = useState<TierDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedIdRef = useRef(selectedId);
  useEffect(() => { selectedIdRef.current = selectedId; }, [selectedId]);

  const load = useCallback(async (keepId?: string) => {
    try {
      const result = await listSellerProducts();
      const items = result.items ?? [];
      setOffers(items);
      const id = keepId ?? selectedIdRef.current ?? items[0]?.id ?? "";
      setSelectedId(id);
      const offer = items.find((item) => item.id === id);
      setRows((offer?.priceTiers ?? []).map((tier) => ({
        minimumQuantity: tier.minimumQuantity,
        maximumQuantity: tier.maximumQuantity ?? "",
        unitPriceToman: String(rialToToman(tier.unitPrice)),
      })));
      setError(null);
    } catch (cause) {
      setError(errorText(cause, "دریافت کالاها ناموفق بود."));
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);

  const selectOffer = (id: string) => {
    setSelectedId(id); setError(null); setSuccess(null);
    const offer = offers.find((item) => item.id === id);
    setRows((offer?.priceTiers ?? []).map((tier) => ({
      minimumQuantity: tier.minimumQuantity,
      maximumQuantity: tier.maximumQuantity ?? "",
      unitPriceToman: String(rialToToman(tier.unitPrice)),
    })));
  };

  const selected = offers.find((item) => item.id === selectedId);

  const save = async () => {
    if (!selected) return;
    setError(null); setSuccess(null);
    const payload: PriceTierInput[] = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const min = toLatinDigits(row.minimumQuantity).trim();
      const max = toLatinDigits(row.maximumQuantity).trim();
      const price = toLatinDigits(row.unitPriceToman).trim();
      if (!/^\d{1,9}(\.\d{1,3})?$/.test(min) || Number(min) <= 0) { setError(`ردیف ${i + 1}: حداقل تعداد معتبر نیست.`); return; }
      if (max && (!/^\d{1,9}(\.\d{1,3})?$/.test(max) || Number(max) <= Number(min))) { setError(`ردیف ${i + 1}: حداکثر تعداد باید بزرگ‌تر از حداقل باشد یا خالی بماند.`); return; }
      if (!/^\d{1,15}$/.test(price) || BigInt(price) <= 0n) { setError(`ردیف ${i + 1}: قیمت واحد باید عدد صحیح مثبت به تومان باشد.`); return; }
      payload.push({ minimumQuantity: min, maximumQuantity: max || null, unitPriceToman: price });
    }
    setSaving(true);
    try {
      const result = await replaceSellerPriceTiers(selected.id, payload);
      setSuccess(result.message);
      await load(selected.id);
    } catch (cause) {
      setError(errorText(cause, "ذخیره پله‌های قیمت ناموفق بود."));
    } finally { setSaving(false); }
  };

  if (loading) return <section className={ws.panel}><LoadingState label="در حال دریافت کالاها..." /></section>;
  if (offers.length === 0) return <section className={ws.panel}><EmptyState title="کالایی ثبت نشده است" description="برای تعریف قیمت پله‌ای، ابتدا کالا ثبت کنید." /></section>;

  return (
    <section className={ws.panel}>
      <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>پله‌های قیمت عمده</h2><p className={ws.panelSubtitle}>برای هر کالا بازه‌های تعداد و قیمت واحد (تومان) را تعریف کنید. محاسبه قیمت سبد و سفارش فقط با همین پله‌ها و روی سرور انجام می‌شود.</p></div></div>
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      <Field label="انتخاب کالا" htmlFor="pricing-offer">
        <Select id="pricing-offer" value={selectedId} onChange={(event) => selectOffer(event.target.value)}>
          {offers.map((offer) => <option key={offer.id} value={offer.id}>{offer.product.name} ({offer.product.baseUnit})</option>)}
        </Select>
      </Field>
      {selected && (
        <p style={{ fontSize: "var(--text-sm)", marginBlock: "var(--space-2)" }}>
          قیمت پایه فعلی: <strong>{selected.unitPrice ? formatToman(rialToToman(selected.unitPrice)) : "تعیین نشده"}</strong> · حداقل سفارش: {toPersianDigits(selected.minimumQuantity)} {selected.product.baseUnit}
        </p>
      )}
      <div style={{ overflowX: "auto", marginBlockStart: "var(--space-4)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "34rem" }}>
          <thead><tr><TH>از تعداد</TH><TH>تا تعداد (اختیاری)</TH><TH>قیمت هر واحد (تومان)</TH><TH>عملیات</TH></tr></thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <TD><Input aria-label={`حداقل تعداد ردیف ${index + 1}`} inputMode="decimal" value={row.minimumQuantity} onChange={(event) => setRows((current) => current.map((r, i) => i === index ? { ...r, minimumQuantity: event.target.value } : r))} /></TD>
                <TD><Input aria-label={`حداکثر تعداد ردیف ${index + 1}`} inputMode="decimal" value={row.maximumQuantity} onChange={(event) => setRows((current) => current.map((r, i) => i === index ? { ...r, maximumQuantity: event.target.value } : r))} placeholder="بدون محدودیت" /></TD>
                <TD><Input aria-label={`قیمت واحد ردیف ${index + 1}`} inputMode="numeric" value={row.unitPriceToman} onChange={(event) => setRows((current) => current.map((r, i) => i === index ? { ...r, unitPriceToman: event.target.value } : r))} /></TD>
                <TD><Button size="sm" variant="danger" onClick={() => setRows((current) => current.filter((_, i) => i !== index))}>حذف</Button></TD>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} style={{ padding: "0.75rem", color: "var(--foreground-muted)" }}>پله‌ای تعریف نشده است؛ قیمت پایه اعمال می‌شود.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className={ws.actionRow} style={{ marginBlockStart: "var(--space-4)" }}>
        <Button size="sm" variant="secondary" disabled={saving || rows.length >= 20} onClick={() => setRows((current) => [...current, { minimumQuantity: "", maximumQuantity: "", unitPriceToman: "" }])}>افزودن پله</Button>
        <Button size="sm" loading={saving} onClick={() => void save()}>ذخیره پله‌های این کالا</Button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Bulk import
const BULK_HEADER = "name,categorySlug,unit,priceToman,minimumQuantity,stockQuantity,brandSlug,sku,shortDescription";
const BULK_SAMPLE = `${BULK_HEADER}\nشکلات تلخ ۷۰٪,chocolate-cocoa,KILOGRAM,650000,5,20,,SKU-001,شکلات کوپرتور`;

export function BulkImportClient() {
  const [csv, setCsv] = useState(BULK_SAMPLE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; createdCount: number; items: Array<{ offerId: string; productId: string; name: string; rowNo: number }> } | null>(null);

  const parseCsv = (): BulkProductRow[] => {
    const text = toLatinDigits(csv).replace(/^\uFEFF/, "").trim();
    if (!text) throw new Error("متن جدولی خالی است.");
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length < 2) throw new Error("پس از سطر عنوان، حداقل یک ردیف کالا وارد کنید.");
    const parseLine = (line: string): string[] => {
      const cells: string[] = []; let current = ""; let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]!;
        if (ch === '"') { if (quoted && line[i + 1] === '"') { current += '"'; i++; } else quoted = !quoted; }
        else if (ch === "," && !quoted) { cells.push(current.trim()); current = ""; }
        else current += ch;
      }
      cells.push(current.trim());
      return cells;
    };
    const headers = parseLine(lines[0]!).map((h) => h.toLowerCase());
    const required = ["name", "categoryslug", "unit", "pricetoman"];
    for (const key of required) if (!headers.includes(key)) throw new Error(`ستون «${key}» در سطر عنوان وجود ندارد. سطر عنوان نمونه: ${BULK_HEADER}`);
    return lines.slice(1).map((line) => {
      const cells = parseLine(line);
      const row: Record<string, string> = {};
      headers.forEach((header, index) => { row[header] = cells[index] ?? ""; });
      return {
        name: row["name"] ?? "", categorySlug: row["categoryslug"] ?? "", unit: (row["unit"] ?? "").toUpperCase(),
        priceToman: row["pricetoman"] ?? "", minimumQuantity: row["minimumquantity"] || "1", stockQuantity: row["stockquantity"] || "0",
        brandSlug: row["brandslug"] || undefined, sku: row["sku"] || undefined, shortDescription: row["shortdescription"] || undefined,
      };
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setResult(null);
    let rows: BulkProductRow[];
    try { rows = parseCsv(); } catch (cause) { setError(errorText(cause, "ساختار جدول معتبر نیست.")); return; }
    if (rows.length > 100) { setError("حداکثر ۱۰۰ کالا در هر بار ورود گروهی مجاز است."); return; }
    setBusy(true);
    try {
      const response = await bulkCreateSellerProducts(rows);
      setResult(response);
    } catch (cause) {
      setError(errorText(cause, "ورود گروهی ناموفق بود."));
    } finally { setBusy(false); }
  };

  const readFile = async (file: File | null) => {
    if (!file) return;
    setCsv(await file.text());
  };

  return (
    <form className={ws.panel} onSubmit={submit} noValidate>
      <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>ورود گروهی کالا از فایل CSV</h2><p className={ws.panelSubtitle}>ستون‌ها: {BULK_HEADER}. واحدهای مجاز: KILOGRAM, GRAM, PIECE, SET, LITER, CARTON, BOX, PACK. کالاها به‌صورت پیش‌نویس ثبت می‌شوند.</p></div></div>
      {error && <Alert tone="danger">{error}</Alert>}
      {result && (
        <Alert tone="success" title="ثبت موفق">
          {result.message} {result.createdCount > 0 && `(${result.createdCount} کالا ثبت شد)`}{" "}
          <Link href="/seller/products" style={{ color: "inherit", fontWeight: 800, textDecoration: "underline" }}>رفتن به مدیریت محصولات</Link>
        </Alert>
      )}
      <Field label="بارگذاری فایل CSV (اختیاری)" htmlFor="bulk-file">
        <Input id="bulk-file" type="file" accept=".csv,text/csv,text/plain" onChange={(event) => void readFile(event.target.files?.[0] ?? null)} />
      </Field>
      <Field label="یا متن جدولی (جدا شده با ویرگول)" htmlFor="bulk-csv">
        <Textarea id="bulk-csv" rows={8} value={csv} onChange={(event) => setCsv(event.target.value)} dir="ltr" style={{ fontFamily: "monospace", fontSize: "var(--text-xs)" }} />
      </Field>
      <div className={ws.actionRow}><Button type="submit" loading={busy}>ثبت گروهی کالاها</Button></div>
    </form>
  );
}

// ------------------------------------------------ Seller profile / store form
export function SellerProfileForm({ mode = "profile" }: { mode?: "profile" | "store" }) {
  const [profile, setProfile] = useState<SellerProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", storeDescription: "", supportPhone: "", supportEmail: "", preparationDays: "3", minimumOrderNote: "",
  });

  const apply = (data: SellerProfileResponse) => {
    setProfile(data);
    const store = data.organization.store;
    setForm({
      name: store.name ?? "",
      storeDescription: store.description ?? "",
      supportPhone: store.supportPhone ?? "",
      supportEmail: store.supportEmail ?? "",
      preparationDays: String(store.preparationDays ?? 3),
      minimumOrderNote: store.minimumOrderNote ?? "",
    });
  };

  useEffect(() => {
    let active = true;
    (mode === "store" ? getSellerProfile() : getSellerProfile())
      .then((data) => { if (active) apply(data); })
      .catch((cause) => { if (active) setLoadError(errorText(cause, "دریافت اطلاعات فروشگاه ناموفق بود.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [mode]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setSuccess(null);
    if (form.name.trim().length < 2) { setError("نام فروشگاه باید حداقل ۲ نویسه باشد."); return; }
    const days = Number(form.preparationDays);
    if (!Number.isInteger(days) || days < 1 || days > 30) { setError("مدت آماده‌سازی باید بین ۱ تا ۳۰ روز باشد."); return; }
    setSaving(true);
    try {
      const result = await updateSellerStore({
        name: form.name.trim(),
        storeDescription: form.storeDescription.trim(),
        supportPhone: form.supportPhone.trim(),
        supportEmail: form.supportEmail.trim(),
        preparationDays: days,
        minimumOrderNote: form.minimumOrderNote.trim(),
      });
      apply(result);
      setSuccess(result.message ?? "اطلاعات فروشگاه ذخیره شد.");
    } catch (cause) {
      setError(errorText(cause, "ذخیره اطلاعات فروشگاه ناموفق بود."));
    } finally { setSaving(false); }
  };

  if (loading) return <section className={ws.panel}><LoadingState label="در حال دریافت اطلاعات فروشگاه..." /></section>;
  if (loadError || !profile) return <section className={ws.panel}><Alert tone="danger">{loadError ?? "اطلاعات دریافت نشد."}</Alert></section>;

  return (
    <form className={ws.panel} onSubmit={submit} noValidate>
      <div className={ws.panelHeader}>
        <div>
          <h2 className={ws.panelTitle}>{mode === "store" ? "تنظیمات فروشگاه" : "پروفایل فروشگاه"}</h2>
          <p className={ws.panelSubtitle}>این اطلاعات در پایگاه داده ذخیره می‌شود و در صفحه عمومی تأمین‌کننده نمایش داده می‌شود.</p>
        </div>
        <Badge tone="info">{profile.organization.store.status}</Badge>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      <div className={ws.formGrid}>
        <Field label="نام فروشگاه" htmlFor="seller-store-name" required><Input id="seller-store-name" value={form.name} onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))} /></Field>
        <Field label="مدت آماده‌سازی (روز)" htmlFor="seller-store-days" required><Input id="seller-store-days" type="number" min={1} max={30} value={form.preparationDays} onChange={(event) => setForm((f) => ({ ...f, preparationDays: event.target.value }))} /></Field>
        <Field label="شماره پشتیبانی" htmlFor="seller-store-phone"><Input id="seller-store-phone" value={form.supportPhone} onChange={(event) => setForm((f) => ({ ...f, supportPhone: event.target.value }))} placeholder="۰۲۱۸۸۸۸۸۸۸۸" /></Field>
        <Field label="ایمیل پشتیبانی" htmlFor="seller-store-email"><Input id="seller-store-email" type="email" dir="ltr" value={form.supportEmail} onChange={(event) => setForm((f) => ({ ...f, supportEmail: event.target.value }))} /></Field>
        <div style={{ gridColumn: "1 / -1" }}><Field label="توضیح فروشگاه" htmlFor="seller-store-desc"><Textarea id="seller-store-desc" rows={4} value={form.storeDescription} onChange={(event) => setForm((f) => ({ ...f, storeDescription: event.target.value }))} /></Field></div>
        <div style={{ gridColumn: "1 / -1" }}><Field label="یادداشت حداقل سفارش" htmlFor="seller-store-note"><Textarea id="seller-store-note" rows={2} value={form.minimumOrderNote} onChange={(event) => setForm((f) => ({ ...f, minimumOrderNote: event.target.value }))} /></Field></div>
      </div>
      {mode === "profile" && (
        <div style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--text-sm)" }}>
          <strong>اطلاعات سازمانی:</strong> {profile.organization.name} · وضعیت سازمان: {profile.organization.status} · نشانی‌های ثبت‌شده: {toPersianDigits(profile.organization.addresses.length)}
          {" · "}<Link href="/seller/company" style={{ color: "var(--brand)", fontWeight: 700 }}>ویرایش اطلاعات شرکت</Link>
        </div>
      )}
      <div className={ws.actionRow}><Button type="submit" loading={saving}>ذخیره تغییرات فروشگاه</Button></div>
    </form>
  );
}

// ------------------------------------------------------------ Company form
export function SellerCompanyForm() {
  const [profile, setProfile] = useState<SellerProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [form, setForm] = useState({ legalName: "", nationalId: "", registrationNo: "", economicCode: "", description: "", website: "", email: "", phone: "" });

  const apply = (data: SellerProfileResponse) => {
    setProfile(data);
    const org = data.organization;
    setForm({
      legalName: org.legalName ?? "", nationalId: org.nationalId ?? "", registrationNo: org.registrationNo ?? "",
      economicCode: org.economicCode ?? "", description: org.description ?? "", website: org.website ?? "",
      email: org.email ?? "", phone: org.phone ?? "",
    });
  };

  useEffect(() => {
    let active = true;
    getSellerCompany().then((data) => { if (active) apply(data); })
      .catch((cause) => { if (active) setLoadError(errorText(cause, "دریافت اطلاعات شرکت ناموفق بود.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const canEdit = profile?.role === "OWNER" || profile?.role === "ADMIN";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setSuccess(null);
    if (!canEdit) { setError("فقط مالک یا مدیر سازمان می‌تواند اطلاعات شرکت را تغییر دهد."); return; }
    if (form.nationalId.trim() && !/^\d{10,11}$/.test(toLatinDigits(form.nationalId.trim()))) { setError("شناسه ملی باید ۱۰ یا ۱۱ رقم باشد."); return; }
    if (form.economicCode.trim() && !/^\d{11}$/.test(toLatinDigits(form.economicCode.trim()))) { setError("کد اقتصادی باید ۱۱ رقم باشد."); return; }
    setSaving(true);
    try {
      const result = await updateSellerCompany({
        legalName: form.legalName.trim(), nationalId: toLatinDigits(form.nationalId.trim()), registrationNo: form.registrationNo.trim(),
        economicCode: toLatinDigits(form.economicCode.trim()), description: form.description.trim(), website: form.website.trim(),
        email: form.email.trim(), phone: form.phone.trim(),
      });
      apply(result);
      setSuccess(result.message ?? "اطلاعات شرکت ذخیره شد.");
    } catch (cause) {
      setError(errorText(cause, "ذخیره اطلاعات شرکت ناموفق بود."));
    } finally { setSaving(false); }
  };

  if (loading) return <section className={ws.panel}><LoadingState label="در حال دریافت اطلاعات شرکت..." /></section>;
  if (loadError || !profile) return <section className={ws.panel}><Alert tone="danger">{loadError ?? "اطلاعات دریافت نشد."}</Alert></section>;

  return (
    <form className={ws.panel} onSubmit={submit} noValidate>
      <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>اطلاعات حقوقی شرکت</h2><p className={ws.panelSubtitle}>این اطلاعات در پایگاه داده ذخیره می‌شود و مبنای بررسی احراز هویت فروشنده است.</p></div></div>
      {!canEdit && <Alert tone="info">فقط مالک یا مدیر سازمان می‌تواند اطلاعات شرکت را ویرایش کند. نقش فعلی: {profile.role}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      <div className={ws.formGrid}>
        <Field label="نام حقوقی شرکت" htmlFor="comp-legal"><Input id="comp-legal" disabled={!canEdit} value={form.legalName} onChange={(event) => setForm((f) => ({ ...f, legalName: event.target.value }))} /></Field>
        <Field label="شناسه ملی" htmlFor="comp-national"><Input id="comp-national" disabled={!canEdit} inputMode="numeric" value={form.nationalId} onChange={(event) => setForm((f) => ({ ...f, nationalId: event.target.value }))} /></Field>
        <Field label="شماره ثبت / پروانه کسب" htmlFor="comp-reg"><Input id="comp-reg" disabled={!canEdit} value={form.registrationNo} onChange={(event) => setForm((f) => ({ ...f, registrationNo: event.target.value }))} /></Field>
        <Field label="کد اقتصادی (۱۱ رقم)" htmlFor="comp-economic"><Input id="comp-economic" disabled={!canEdit} inputMode="numeric" value={form.economicCode} onChange={(event) => setForm((f) => ({ ...f, economicCode: event.target.value }))} /></Field>
        <Field label="وب‌سایت" htmlFor="comp-web"><Input id="comp-web" dir="ltr" disabled={!canEdit} value={form.website} onChange={(event) => setForm((f) => ({ ...f, website: event.target.value }))} placeholder="https://example.com" /></Field>
        <Field label="ایمیل سازمان" htmlFor="comp-email"><Input id="comp-email" type="email" dir="ltr" disabled={!canEdit} value={form.email} onChange={(event) => setForm((f) => ({ ...f, email: event.target.value }))} /></Field>
        <Field label="تلفن سازمان" htmlFor="comp-phone"><Input id="comp-phone" dir="ltr" disabled={!canEdit} value={form.phone} onChange={(event) => setForm((f) => ({ ...f, phone: event.target.value }))} /></Field>
        <div style={{ gridColumn: "1 / -1" }}><Field label="توضیحات شرکت" htmlFor="comp-desc"><Textarea id="comp-desc" rows={4} disabled={!canEdit} value={form.description} onChange={(event) => setForm((f) => ({ ...f, description: event.target.value }))} /></Field></div>
      </div>
      <div className={ws.actionRow}><Button type="submit" loading={saving} disabled={!canEdit}>ذخیره اطلاعات شرکت</Button></div>
    </form>
  );
}

// -------------------------------------------------------- Verification flow
const VERIFICATION_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "در انتظار تکمیل مدارک", tone: "warning" },
  UNDER_REVIEW: { label: "در حال بررسی", tone: "info" },
  APPROVED: { label: "تأییدشده", tone: "success" },
  REJECTED: { label: "ردشده", tone: "danger" },
  EXPIRED: { label: "منقضی‌شده", tone: "neutral" },
};
const DOCUMENT_TYPES: Array<[string, string]> = [
  ["BUSINESS_LICENSE", "پروانه کسب / مجوز فعالیت"],
  ["NATIONAL_ID", "کارت ملی / شناسنامه مسئول"],
  ["REGISTRATION", "روزنامه رسمی / اساسنامه"],
  ["TAX", "مدرک مالیاتی / کد اقتصادی"],
  ["OTHER", "سایر مدارک"],
];

export function VerificationClient() {
  const [profile, setProfile] = useState<SellerProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [documentType, setDocumentType] = useState("BUSINESS_LICENSE");
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await getSellerVerification();
      setProfile(result);
      setError(null);
    } catch (cause) { setLoadError(errorText(cause, "دریافت وضعیت احراز هویت ناموفق بود.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setSuccess(null);
    if (!file) { setError("یک فایل مدرک انتخاب کنید."); return; }
    if (file.size > 5 * 1024 * 1024) { setError("حجم مدرک حداکثر ۵ مگابایت است."); return; }
    setBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(new Error("خواندن فایل ناموفق بود."));
        reader.readAsDataURL(file);
      });
      const result = await uploadSellerVerificationDocument({ documentType, fileName: file.name, mimeType: file.type || "application/octet-stream", contentBase64: base64 });
      setSuccess(result.message);
      setFile(null);
      await load();
    } catch (cause) { setError(errorText(cause, "بارگذاری مدرک ناموفق بود.")); }
    finally { setBusy(false); }
  };

  const submit = async () => {
    setError(null); setSuccess(null); setBusy(true);
    try {
      const result = await submitSellerVerification();
      setSuccess(result.message ?? "درخواست احراز هویت ارسال شد.");
      await load();
    } catch (cause) { setError(errorText(cause, "ارسال درخواست ناموفق بود.")); }
    finally { setBusy(false); }
  };

  if (loading) return <section className={ws.panel}><LoadingState label="در حال دریافت وضعیت احراز هویت..." /></section>;
  if (loadError || !profile) return <section className={ws.panel}><Alert tone="danger">{loadError ?? "اطلاعات دریافت نشد."}</Alert></section>;

  const verification = profile.verification;
  const status = verification ? VERIFICATION_STATUS[verification.status] ?? { label: verification.status, tone: "neutral" as BadgeTone } : { label: "درخواستی ثبت نشده", tone: "neutral" as BadgeTone };
  const org = profile.organization;
  const canUpload = !verification || verification.status === "PENDING" || verification.status === "REJECTED";
  const canSubmit = Boolean(verification && verification.status === "PENDING" && verification.documents.length > 0);
  const companyComplete = Boolean(org.legalName?.trim() && org.nationalId?.trim() && org.economicCode?.trim());

  return (
    <div style={{ display: "grid", gap: "var(--space-5)" }}>
      <section className={ws.panel}>
        <div className={ws.panelHeader}>
          <div><h2 className={ws.panelTitle}>وضعیت احراز هویت فروشنده</h2><p className={ws.panelSubtitle}>مدارک این بخش در سرویس ذخیره‌سازی بارگذاری می‌شود و توسط کارشناسان بررسی می‌گردد.</p></div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        {success && <Alert tone="success">{success}</Alert>}
        {verification?.rejectionReason && <Alert tone="danger" title="علت رد درخواست">{verification.rejectionReason}</Alert>}
        {!companyComplete && (
          <Alert tone="warning">پیش از ارسال درخواست، نام حقوقی، شناسه ملی و کد اقتصادی را در بخش <Link href="/seller/company" style={{ color: "inherit", fontWeight: 700 }}>اطلاعات شرکت</Link> کامل کنید.</Alert>
        )}
        <div style={{ display: "grid", gap: "0.5rem", fontSize: "var(--text-sm)" }}>
          <div>کد پیگیری: <strong>{verification?.referenceCode ?? "—"}</strong></div>
          <div>تاریخ ارسال: <strong>{verification?.submittedAt ? formatJalaliDateTime(verification.submittedAt) : "—"}</strong></div>
          {verification?.reviewedAt && <div>تاریخ بررسی: <strong>{formatJalaliDateTime(verification.reviewedAt)}</strong></div>}
          <div>وضعیت فروشگاه: <strong>{org.store.status}</strong> · وضعیت سازمان: <strong>{org.status}</strong></div>
        </div>
      </section>

      <section className={ws.panel}>
        <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>مدارک بارگذاری‌شده</h2><p className={ws.panelSubtitle}>فرمت‌های مجاز: PDF، JPG، PNG، WEBP · حداکثر ۵ مگابایت برای هر مدرک.</p></div></div>
        {verification && verification.documents.length > 0 ? (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "30rem" }}>
              <thead><tr><TH>نوع مدرک</TH><TH>نام فایل</TH><TH>حجم</TH><TH>تاریخ</TH><TH>دانلود</TH></tr></thead>
              <tbody>
                {verification.documents.map((doc) => (
                  <tr key={doc.id}>
                    <TD>{DOCUMENT_TYPES.find(([value]) => value === doc.documentType)?.[1] ?? doc.documentType}</TD>
                    <TD>{doc.originalName}</TD>
                    <TD>{toPersianDigits((Number(doc.fileSize) / 1024).toFixed(0))} KB</TD>
                    <TD>{formatJalaliDate(doc.createdAt)}</TD>
                    <TD><a href={`${API_BASE_URL}/seller/verification/documents/${encodeURIComponent(doc.id)}/download`} target="_blank" rel="noopener noreferrer" style={{ color: "var(--brand)", fontWeight: 700 }}>دریافت</a></TD>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-sm)" }}>هنوز مدرکی بارگذاری نشده است.</p>
        )}
        {canUpload && (
          <form onSubmit={upload} style={{ marginBlockStart: "var(--space-4)", display: "grid", gap: "var(--space-3)" }} noValidate>
            <div className={ws.formGrid}>
              <Field label="نوع مدرک" htmlFor="verification-type">
                <Select id="verification-type" value={documentType} onChange={(event) => setDocumentType(event.target.value)}>
                  {DOCUMENT_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </Field>
              <Field label="فایل مدرک" htmlFor="verification-file">
                <Input id="verification-file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              </Field>
            </div>
            <div><Button type="submit" size="sm" loading={busy}>بارگذاری مدرک</Button></div>
          </form>
        )}
        {verification?.status === "APPROVED" && <Alert tone="success">احراز هویت فروشگاه شما تأیید شده است.</Alert>}
        <div className={ws.actionRow} style={{ marginBlockStart: "var(--space-4)" }}>
          {verification?.status === "PENDING" || verification?.status === "REJECTED" ? (
            <Button onClick={() => void submit()} loading={busy} disabled={!canSubmit}>ارسال درخواست برای بررسی</Button>
          ) : null}
          {verification?.status === "PENDING" && verification.documents.length === 0 && <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>برای ارسال، حداقل یک مدرک بارگذاری کنید.</span>}
        </div>
      </section>
    </div>
  );
}

// --------------------------------------------------------------- Customers
const CUSTOMER_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  repeat: { label: "خریدار تکرارشونده", tone: "success" },
  new: { label: "خریدار جدید", tone: "info" },
  inactive: { label: "غیرفعال", tone: "neutral" },
};

export function CustomersClient() {
  const [data, setData] = useState<SellerCustomersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSellerCustomers().then((result) => { if (active) setData(result); })
      .catch((cause) => { if (active) setError(errorText(cause, "دریافت مشتریان ناموفق بود.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) return <section className={ws.panel}><LoadingState label="در حال استخراج مشتریان از سفارش‌ها..." /></section>;
  if (error || !data) return <section className={ws.panel}><Alert tone="danger">{error ?? "اطلاعات دریافت نشد."}</Alert></section>;

  return (
    <div style={{ display: "grid", gap: "var(--space-5)" }}>
      <div className={ws.performance} style={{ display: "grid", gap: "var(--space-3)", gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))" }}>
        <StatTile label="کل مشتریان" value={toPersianDigits(data.summary.totalCustomers)} />
        <StatTile label="تکرارشونده" value={toPersianDigits(data.summary.repeatCustomers)} />
        <StatTile label="جدید" value={toPersianDigits(data.summary.newCustomers)} />
        <StatTile label="غیرفعال" value={toPersianDigits(data.summary.inactiveCustomers)} />
      </div>
      <section className={ws.panel}>
        <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>مشتریان فروشگاه شما</h2><p className={ws.panelSubtitle}>این فهرست فقط از سفارش‌های همین فروشگاه استخراج می‌شود؛ سفارش‌های لغوشده در محاسبات نیستند.</p></div></div>
        {data.items.length === 0 ? (
          <EmptyState title="هنوز سفارشی از مشتریان ثبت نشده است" description="پس از ثبت سفارش خریداران، اطلاعات مشتریان در این صفحه نمایش داده می‌شود." />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "36rem" }}>
              <thead><tr><TH>کسب‌وکار خریدار</TH><TH>شهر</TH><TH>تعداد سفارش</TH><TH>مبلغ خرید</TH><TH>آخرین خرید</TH><TH>وضعیت</TH></tr></thead>
              <tbody>
                {data.items.map((customer) => {
                  const status = CUSTOMER_STATUS[customer.status] ?? { label: customer.status, tone: "neutral" as BadgeTone };
                  return (
                    <tr key={customer.organizationId}>
                      <TD><strong>{customer.name}</strong><div style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>{customer.type}</div></TD>
                      <TD>{customer.city ?? "نامشخص"}</TD>
                      <TD>{toPersianDigits(customer.ordersCount)}</TD>
                      <TD>{formatToman(rialToToman(customer.totalSpentRials))}</TD>
                      <TD>{formatJalaliDate(customer.lastOrderAt)}</TD>
                      <TD><Badge tone={status.tone}>{status.label}</Badge></TD>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

// ------------------------------------------------------------ Sales report
export function SalesReportClient() {
  const [report, setReport] = useState<SellerSalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const load = useCallback(async (fromValue?: string, toValue?: string) => {
    try {
      const result = await getSellerSalesReport(fromValue || undefined, toValue || undefined);
      setReport(result);
      setError(null);
    } catch (cause) { setError(errorText(cause, "دریافت گزارش فروش ناموفق بود.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);

  const maxCategory = Math.max(1, ...(report?.byCategory.map((row) => rialToToman(row.revenueRials)) ?? [0]));

  return (
    <div style={{ display: "grid", gap: "var(--space-5)" }}>
      <form className={ws.panel} onSubmit={(event) => { event.preventDefault(); setLoading(true); void load(from, to); }} noValidate>
        <div className={ws.formGrid}>
          <Field label="از تاریخ" htmlFor="sales-from"><Input id="sales-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
          <Field label="تا تاریخ" htmlFor="sales-to"><Input id="sales-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
        </div>
        <div className={ws.actionRow}><Button type="submit" size="sm" loading={loading}>اعمال بازه</Button></div>
      </form>
      {error && <Alert tone="danger">{error}</Alert>}
      {loading && !report && <LoadingState label="در حال محاسبه گزارش..." />}
      {report && (
        <>
          <div style={{ display: "grid", gap: "var(--space-3)", gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))" }}>
            <StatTile label="تعداد سفارش" value={toPersianDigits(report.summary.ordersCount)} />
            <StatTile label="ارزش فروش" value={formatToman(rialToToman(report.summary.revenueRials))} />
            <StatTile label="تعداد کالای فروخته‌شده" value={toPersianDigits(report.summary.totalQuantity)} />
            <StatTile label="میانگین سفارش" value={formatToman(rialToToman(report.summary.averageOrderRials))} />
          </div>
          <section className={ws.panel}>
            <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>فروش بر اساس دسته کالا</h2><p className={ws.panelSubtitle}>بازه: {formatJalaliDate(report.range.from)} تا {formatJalaliDate(report.range.to)}</p></div></div>
            {report.byCategory.length === 0 ? <EmptyState title="فروشی در این بازه ثبت نشده است" /> : (
              <div style={{ display: "grid", gap: "var(--space-3)" }}>
                {report.byCategory.map((row) => (
                  <div key={row.categoryId}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-sm)", marginBlockEnd: "0.25rem" }}>
                      <strong>{row.name}</strong>
                      <span>{formatToman(rialToToman(row.revenueRials))} · {toPersianDigits(row.sharePercent)}٪</span>
                    </div>
                    <div style={{ height: "0.6rem", background: "var(--surface-muted)", borderRadius: 6 }}>
                      <div style={{ height: "100%", width: `${Math.max(2, Math.round((rialToToman(row.revenueRials) / maxCategory) * 100))}%`, background: "var(--brand)", borderRadius: 6 }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className={ws.panel}>
            <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>روند روزانه فروش</h2><p className={ws.panelSubtitle}>۱۴ روز پایانی بازه انتخاب‌شده</p></div></div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "22rem" }}>
                <thead><tr><TH>تاریخ</TH><TH>تعداد سفارش</TH><TH>فروش</TH></tr></thead>
                <tbody>
                  {report.trend.map((row) => (
                    <tr key={row.date}><TD>{formatJalaliDate(row.date)}</TD><TD>{toPersianDigits(row.ordersCount)}</TD><TD>{formatToman(rialToToman(row.revenueRials))}</TD></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------- Revenue report
export function RevenueReportClient() {
  const [report, setReport] = useState<SellerRevenueReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSellerRevenueReport().then((result) => { if (active) setReport(result); })
      .catch((cause) => { if (active) setError(errorText(cause, "دریافت تحلیل درآمد ناموفق بود.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) return <section className={ws.panel}><LoadingState label="در حال محاسبه درآمد..." /></section>;
  if (error || !report) return <section className={ws.panel}><Alert tone="danger">{error ?? "اطلاعات دریافت نشد."}</Alert></section>;

  const s = report.summary;
  const maxCategory = Math.max(1, ...report.byCategory.map((row) => rialToToman(row.revenueRials)));
  const SETTLEMENT_LABELS: Record<string, string> = { READY: "آماده تسویه", PAID: "پرداخت‌شده", REVIEW: "نیازمند بررسی", PENDING: "در انتظار" };

  return (
    <div style={{ display: "grid", gap: "var(--space-5)" }}>
      <div style={{ display: "grid", gap: "var(--space-3)", gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))" }}>
        <StatTile label="فروش کل" value={formatToman(rialToToman(s.grossSalesRials))} detail={`${toPersianDigits(s.ordersCount)} سفارش`} />
        <StatTile label="فروش ماه جاری" value={formatToman(rialToToman(s.monthRevenueRials))} />
        <StatTile label="درآمد خالص تسویه‌شده" value={formatToman(rialToToman(s.settledNetRials))} detail={`کارمزد: ${formatToman(rialToToman(s.commissionRials))}`} />
        <StatTile label="پرداخت‌شده به فروشنده" value={formatToman(rialToToman(s.paidOutRials))} />
        <StatTile label="آماده تسویه" value={formatToman(rialToToman(s.readyForPayoutRials))} detail={`${toPersianDigits(s.settlementsCount)} تسویه`} />
      </div>
      <section className={ws.panel}>
        <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>سهم دسته‌ها از درآمد</h2><p className={ws.panelSubtitle}>بر اساس اقلام سفارش‌های غیرلغوشده فروشگاه شما</p></div></div>
        {report.byCategory.length === 0 ? <EmptyState title="هنوز فروشی ثبت نشده است" /> : (
          <div style={{ display: "grid", gap: "var(--space-3)" }}>
            {report.byCategory.map((row) => (
              <div key={row.categoryId}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-sm)", marginBlockEnd: "0.25rem" }}>
                  <strong>{row.name}</strong><span>{formatToman(rialToToman(row.revenueRials))} · {toPersianDigits(row.sharePercent)}٪</span>
                </div>
                <div style={{ height: "0.6rem", background: "var(--surface-muted)", borderRadius: 6 }}>
                  <div style={{ height: "100%", width: `${Math.max(2, Math.round((rialToToman(row.revenueRials) / maxCategory) * 100))}%`, background: "var(--brand)", borderRadius: 6 }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className={ws.panel}>
        <div className={ws.panelHeader}><div><h2 className={ws.panelTitle}>آخرین تسویه‌ها</h2></div></div>
        {report.settlements.length === 0 ? <EmptyState title="تسویه‌ای ثبت نشده است" /> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "32rem" }}>
              <thead><tr><TH>تاریخ</TH><TH>مبلغ ناخالص</TH><TH>کارمزد</TH><TH>خالص</TH><TH>وضعیت</TH><TH>تاریخ پرداخت</TH></tr></thead>
              <tbody>
                {report.settlements.map((row, index) => (
                  <tr key={index}>
                    <TD>{formatJalaliDate(row.createdAt)}</TD>
                    <TD>{formatToman(rialToToman(row.grossAmountRials))}</TD>
                    <TD>{formatToman(rialToToman(row.commissionRials))}</TD>
                    <TD><strong>{formatToman(rialToToman(row.netAmountRials))}</strong></TD>
                    <TD>{SETTLEMENT_LABELS[row.status] ?? row.status}</TD>
                    <TD>{row.paidAt ? formatJalaliDate(row.paidAt) : "—"}</TD>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
