"use client";

import { useEffect, useState, type FormEvent } from "react";
import { WorkspacePage, type WorkspaceBlueprint } from "@/components/workspace/WorkspacePage";
import { Alert } from "@/components/ui/Surface";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { apiRequest, ApiError } from "@/lib/api/client";
import { PERSIAN_PROVINCES } from "@/lib/mock/workspace";
import { isValidIranianMobile, isValidPostalCode } from "@/lib/validation/iranian";
import styles from "@/components/workspace/workspace.module.css";

type Address = { id: string; title: string; recipient: string; phone: string; province: string; city: string; postalCode: string; addressLine: string; isDefault: boolean };

const blueprintBase: Omit<WorkspaceBlueprint, "panels"> = {
  eyebrow: "فضای خریدار • نشانی",
  title: "نشانی‌ها",
  description: "نشانی‌های تحویل شما از طریق API واقعی ذخیره و در تسویه‌حساب استفاده می‌شوند.",
  action: { label: "رفتن به تسویه‌حساب", href: "/checkout" },
};

export default function BuyerAddressesPage() {
  const [items, setItems] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", recipient: "", phone: "", province: PERSIAN_PROVINCES[0] as string, city: "", postalCode: "", addressLine: "" });
  const [busy, setBusy] = useState(false);

  const load = async () => { setLoading(true); setError(null); try { setItems(await apiRequest<Address[]>("/buyer/addresses")); } catch (e) { setError(e instanceof ApiError ? e.message : "خطا در دریافت نشانی‌ها."); } finally { setLoading(false); } };
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void load();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(null);
    if (form.title.trim().length < 2 || form.recipient.trim().length < 2 || form.city.trim().length < 2 || form.addressLine.trim().length < 5) return setError("اطلاعات نشانی کامل نیست.");
    if (!isValidIranianMobile(form.phone)) return setError("شماره موبایل نامعتبر است.");
    if (!isValidPostalCode(form.postalCode)) return setError("کد پستی باید ۱۰ رقم باشد.");
    setBusy(true);
    try { await apiRequest("/buyer/addresses", { method: "POST", body: JSON.stringify({ ...form, isDefault: items.length === 0 }) }); setForm({ title: "", recipient: "", phone: "", province: PERSIAN_PROVINCES[0] as string, city: "", postalCode: "", addressLine: "" }); await load(); }
    catch (e2) { setError(e2 instanceof ApiError ? e2.message : "ثبت نشانی ناموفق بود."); } finally { setBusy(false); }
  };

  const remove = async (id: string) => { setError(null); try { await apiRequest(`/buyer/addresses/${id}`, { method: "DELETE" }); await load(); } catch (e) { setError(e instanceof ApiError ? e.message : "حذف نشانی ناموفق بود."); } };

  const blueprint: WorkspaceBlueprint = {
    ...blueprintBase,
    panels: [
      { kind: "list", title: "نشانی‌های ثبت‌شده", subtitle: loading ? "در حال دریافت..." : `${items.length} نشانی`, items: items.map((a) => ({ title: a.title, meta: `${a.recipient} • ${a.phone}`, description: `${a.province}، ${a.city} — ${a.addressLine} • کدپستی ${a.postalCode}${a.isDefault ? " • پیش‌فرض" : ""}`, badge: a.isDefault ? { status: "approved", label: "پیش‌فرض" } : undefined })) },
    ],
  };

  return (
    <WorkspacePage blueprint={blueprint}>
      <section className={styles.panel}>
        <div className={styles.panelHeader}><h2 className={styles.panelTitle}>افزودن نشانی جدید</h2></div>
        {error && <Alert tone="danger">{error}</Alert>}
        <form onSubmit={submit} className={styles.formGrid} noValidate>
          <Field label="عنوان" htmlFor="addr-title" required><Input id="addr-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="نام گیرنده" htmlFor="addr-recipient" required><Input id="addr-recipient" value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} /></Field>
          <Field label="موبایل" htmlFor="addr-phone" required><Input id="addr-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="استان" htmlFor="addr-province" required><Select id="addr-province" value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })}>{PERSIAN_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field>
          <Field label="شهر" htmlFor="addr-city" required><Input id="addr-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
          <Field label="کد پستی" htmlFor="addr-postal" required><Input id="addr-postal" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></Field>
          <div style={{ gridColumn: "1 / -1" }}><Field label="نشانی دقیق" htmlFor="addr-line" required><Textarea id="addr-line" value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} /></Field></div>
          <div className={styles.actionRow}><Button type="submit" disabled={busy}>{busy ? "در حال ثبت..." : "ذخیره نشانی"}</Button></div>
        </form>
        {items.length > 0 && <div style={{ marginTop: "var(--space-4)", display: "grid", gap: "0.5rem" }}>{items.map((a) => <div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "center", borderTop: "1px solid var(--border)", paddingTop: "0.5rem" }}><span style={{ fontSize: "var(--text-sm)" }}>{a.title} — {a.city}</span><Button variant="ghost" size="sm" onClick={() => void remove(a.id)}>حذف</Button></div>)}</div>}
      </section>
    </WorkspacePage>
  );
}
