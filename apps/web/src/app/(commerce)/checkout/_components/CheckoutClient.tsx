"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { PERSIAN_PROVINCES } from "@/lib/mock/workspace";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { isValidIranianMobile, isValidPostalCode } from "@/lib/validation/iranian";
import { ApiError } from "@/lib/api/client";
import { checkoutPreview, createAddress, createCheckout, listAddresses, startPayment, type ApiAddress, type CheckoutPreview } from "@/lib/api/commerce";
import styles from "../../commerce.module.css";

function rialToToman(v: string | undefined) { if (!v) return 0; return Number(BigInt(v) / 10n); }
function makeIdempotencyKey(prefix: string) { return `${prefix}:${crypto.randomUUID()}`; }

export function CheckoutClient() {
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [addresses, setAddresses] = useState<ApiAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [addressId, setAddressId] = useState("");
  const [shipping, setShipping] = useState("standard");
  const [note, setNote] = useState("");
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newRecipient, setNewRecipient] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [newProvince, setNewProvince] = useState<string>(PERSIAN_PROVINCES[0]);
  const [newCity, setNewCity] = useState("");
  const [newLine, setNewLine] = useState("");
  const [newPostal, setNewPostal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const checkoutKeyRef = useRef<string | null>(null);
  const paymentKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        if (!active) return;
        setLoading(true); setError(null);
        try {
          const [p, a] = await Promise.all([checkoutPreview(), listAddresses()]);
          if (!active) return;
          setPreview(p);
          setAddresses(a);
          const def = a.find((x) => x.isDefault) ?? a[0];
          if (def) setAddressId(def.id);
        } catch (e) {
          if (active) setError(e instanceof ApiError ? e.message : "امکان بارگذاری اطلاعات تسویه‌حساب وجود ندارد.");
        } finally {
          if (active) setLoading(false);
        }
      })();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const lines = preview?.items ?? [];
  const total = rialToToman(preview?.total);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (lines.length === 0) return setError("سبد خرید خالی است.");
    let selectedAddressId = addressId;
    setSubmitting(true);
    try {
      if (showNewAddress) {
        if (newTitle.trim().length < 2 || newRecipient.trim().length < 2 || newCity.trim().length < 2 || newLine.trim().length < 5) throw new Error("اطلاعات نشانی جدید کامل نیست.");
        if (!isValidIranianMobile(newMobile)) throw new Error("شماره موبایل گیرنده نامعتبر است.");
        if (!isValidPostalCode(newPostal)) throw new Error("کد پستی باید ۱۰ رقم باشد.");
        const created = await createAddress({ title: newTitle.trim(), recipient: newRecipient.trim(), phone: newMobile.trim(), province: newProvince, city: newCity.trim(), postalCode: newPostal.trim(), addressLine: newLine.trim(), isDefault: addresses.length === 0 });
        selectedAddressId = created.id;
        setAddresses((prev) => [...prev, created]);
        setAddressId(created.id);
        setShowNewAddress(false);
      }
      if (!selectedAddressId) throw new Error("یک نشانی تحویل انتخاب کنید.");

      // Backend currently creates order as IRR rial total; shipping/payment method selection is recorded as note for now.
      const checkoutKey = checkoutKeyRef.current ?? (checkoutKeyRef.current = makeIdempotencyKey("checkout"));
      const paymentKey = paymentKeyRef.current ?? (paymentKeyRef.current = makeIdempotencyKey("payment"));
      const order = await createCheckout({ shippingAddressId: selectedAddressId, notes: [note.trim(), `shipping=${shipping}`].filter(Boolean).join(" | "), idempotencyKey: checkoutKey });
      const payment = await startPayment(order.id, paymentKey);
      window.location.href = payment.redirectUrl;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : "ثبت سفارش ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className={styles.page}><Skeleton lines={8} /></div>;
  if (!preview || lines.length === 0) {
    return (
      <EmptyState
        icon="🛒"
        title="امکان ادامه خرید وجود ندارد"
        description={error ?? "سبد خرید شما خالی است."}
        action={<Link href="/products" className={buttonClasses("primary")}>مشاهده محصولات</Link>}
      />
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className={styles.stepBar} aria-label="مراحل خرید">
        <span className={styles.step}>۱. سبد خرید</span>
        <span className={[styles.step, styles.stepActive].join(" ")}>۲. نشانی و پرداخت</span>
        <span className={styles.step}>۳. نتیجه سفارش</span>
      </div>

      <h1 style={{ fontSize: "var(--text-2xl)" }}>تسویه‌حساب</h1>
      <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>
        قیمت و موجودی در سرور بررسی می‌شود. سفارش فقط پس از ثبت موفق ایجاد می‌گردد و پرداخت از طریق درگاه امن انجام می‌شود.
      </p>

      <div className={styles.layout} style={{ marginBlockStart: "var(--space-6)" }}>
        <div style={{ display: "grid", gap: "var(--space-5)" }}>
          {error && <Alert tone="danger">{error}</Alert>}

          <section className={styles.panel}>
            <h2>۱. نشانی تحویل</h2>
            <div className={styles.optionGrid}>
              {addresses.map((address) => (
                <label key={address.id} className={[styles.optionCard, addressId === address.id ? styles.optionCardActive : ""].join(" ")}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <input type="radio" name="delivery-address" checked={addressId === address.id} onChange={() => setAddressId(address.id)} style={{ accentColor: "var(--brand)" }} />
                    <strong>{address.title}</strong>
                  </div>
                  <span>{address.recipient} • {address.province}، {address.city}</span>
                  <span>{address.addressLine}</span>
                </label>
              ))}
            </div>
            <button type="button" onClick={() => setShowNewAddress((value) => !value)} style={{ marginBlockStart: "var(--space-4)", color: "var(--brand)", fontWeight: 700, fontSize: "var(--text-sm)" }}>
              {showNewAddress ? "انصراف از نشانی جدید" : "+ افزودن نشانی جدید"}
            </button>

            {showNewAddress && (
              <div className={styles.formGrid} style={{ marginBlockStart: "var(--space-4)" }}>
                <Field label="عنوان نشانی" htmlFor="co-title" required><Input id="co-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} /></Field>
                <Field label="نام گیرنده" htmlFor="co-recipient" required><Input id="co-recipient" value={newRecipient} onChange={(e) => setNewRecipient(e.target.value)} /></Field>
                <Field label="شماره همراه" htmlFor="co-mobile" required><Input id="co-mobile" type="tel" inputMode="tel" value={newMobile} onChange={(e) => setNewMobile(e.target.value)} placeholder="0912..." /></Field>
                <Field label="استان" htmlFor="co-province" required>
                  <Select id="co-province" value={newProvince} onChange={(e) => setNewProvince(e.target.value)}>
                    {PERSIAN_PROVINCES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </Select>
                </Field>
                <Field label="شهر" htmlFor="co-city" required><Input id="co-city" value={newCity} onChange={(e) => setNewCity(e.target.value)} /></Field>
                <Field label="کد پستی" htmlFor="co-postal" hint="۱۰ رقم"><Input id="co-postal" inputMode="numeric" value={newPostal} onChange={(e) => setNewPostal(e.target.value)} /></Field>
                <div style={{ gridColumn: "1 / -1" }}>
                  <Field label="نشانی دقیق" htmlFor="co-line" required><Textarea id="co-line" value={newLine} onChange={(e) => setNewLine(e.target.value)} /></Field>
                </div>
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <h2>۲. ارسال</h2>
            <div className={styles.optionGrid} style={{ marginBlockStart: "var(--space-4)" }}>
              <label className={[styles.optionCard, shipping === "standard" ? styles.optionCardActive : ""].join(" ")}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input type="radio" name="shipping" checked={shipping === "standard"} onChange={() => setShipping("standard")} style={{ accentColor: "var(--brand)" }} />
                  <strong>ارسال استاندارد</strong>
                </div>
                <span>هزینه ارسال در این نسخه در سرور صفر محاسبه می‌شود (در صورت فعال‌سازی سیاست ارسال، در فاکتور لحاظ خواهد شد).</span>
              </label>
            </div>
            <div style={{ marginBlockStart: "var(--space-4)" }}>
              <Field label="توضیحات سفارش" htmlFor="co-note"><Textarea id="co-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="توضیح برای فروشنده..." /></Field>
            </div>
          </section>

          <section className={styles.panel}>
            <h2>۳. پرداخت</h2>
            <Alert tone="info" title="پرداخت آنلاین">پرداخت از طریق درگاه زرین‌پال انجام می‌شود. نتیجه نهایی فقط با تأیید سمت سرور معتبر است.</Alert>
          </section>
        </div>

        <aside className={styles.summary}>
          <h2 style={{ fontSize: "var(--text-lg)" }}>خلاصه سفارش</h2>
          <div className={styles.summaryRow}><span>تعداد اقلام</span><strong>{toPersianDigits(lines.length)}</strong></div>
          {lines.map((line) => (
            <div key={line.id} className={styles.summaryRow} style={{ fontSize: "var(--text-xs)" }}>
              <span>{line.productName} × {toPersianDigits(Number(line.quantity))}</span>
              <strong>{formatToman(rialToToman(line.lineTotal))}</strong>
            </div>
          ))}
          <div className={styles.summaryTotal}><span>مبلغ قابل پرداخت</span><span>{formatToman(total)}</span></div>
          <button type="submit" className={buttonClasses("primary", "lg", true)} disabled={submitting}>{submitting ? "در حال ثبت..." : "ثبت سفارش و انتقال به پرداخت"}</button>
          <Link href="/cart" className={buttonClasses("secondary", "sm", true)}>بازگشت به سبد</Link>
        </aside>
      </div>
    </form>
  );
}
