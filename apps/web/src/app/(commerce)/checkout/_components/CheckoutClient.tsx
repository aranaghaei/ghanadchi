"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, EmptyState } from "@/components/ui/Feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { DEMO_ADDRESSES, PERSIAN_PROVINCES } from "@/lib/mock/workspace";
import { formatToman, toPersianDigits } from "@/lib/format/persian";
import { isValidIranianMobile, isValidPostalCode } from "@/lib/validation/iranian";
import { useDemoStore } from "@/lib/state/demo-store";
import { findProduct } from "@/lib/mock/catalog";
import styles from "../../commerce.module.css";

export function CheckoutClient() {
  const { cart } = useDemoStore();
  const [addressId, setAddressId] = useState(DEMO_ADDRESSES[0]?.id ?? "");
  const [shipping, setShipping] = useState("standard");
  const [payment, setPayment] = useState("transfer");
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
  const [reviewed, setReviewed] = useState(false);

  const lines = cart
    .map((line) => ({ ...line, product: findProduct(line.slug) }))
    .filter((entry): entry is typeof entry & { product: NonNullable<typeof entry.product> } => entry.product !== undefined);
  const total = lines.reduce((sum, line) => {
    const tier = [...line.product.wholesaleTiers].reverse().find((entry) => line.quantity >= entry.minQuantity);
    return sum + (tier?.unitPrice ?? line.product.basePrice) * line.quantity;
  }, 0);
  const coldChainRequired = lines.some((line) => ["cream-dairy", "chocolate-cocoa"].includes(line.product.categorySlug));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setReviewed(false);
    if (lines.length === 0) return setError("سبد خرید خالی است.");
    if (showNewAddress) {
      if (newTitle.trim().length < 2 || newRecipient.trim().length < 2 || newCity.trim().length < 2 || newLine.trim().length < 5) {
        return setError("اطلاعات نشانی جدید را کامل کنید.");
      }
      if (!isValidIranianMobile(newMobile)) return setError("شماره همراه نشانی جدید معتبر نیست.");
      if (newPostal && !isValidPostalCode(newPostal)) return setError("کد پستی باید ۱۰ رقم باشد.");
    }
    if (coldChainRequired && shipping !== "cold_chain") {
      return setError("برای کالاهای حساس به دما، گزینه ارسال زنجیره سرد را انتخاب کنید.");
    }
    setError(null);
    setReviewed(true);
  };

  if (lines.length === 0) {
    return (
      <EmptyState
        icon="▤"
        title="امکان ادامه به تسویه وجود ندارد"
        description="ابتدا کالاهایی را به سبد پیش‌نمایش اضافه کنید."
        action={<Link href="/products" className={buttonClasses("primary")}>مشاهده کاتالوگ</Link>}
      />
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className={styles.stepBar} aria-label="مراحل خرید">
        <span className={styles.step}>۱. سبد خرید</span>
        <span className={[styles.step, styles.stepActive].join(" ")}>۲. نشانی و ارسال</span>
        <span className={styles.step}>۳. بررسی نهایی</span>
      </div>

      <h1 style={{ fontSize: "var(--text-2xl)" }}>نشانی، ارسال و روش پرداخت</h1>
      <p style={{ marginBlockStart: "var(--space-2)", color: "var(--foreground-muted)" }}>
        این فرم صرفاً ساختار تسویه را نشان می‌دهد و هیچ سفارش یا پرداختی ثبت نمی‌کند.
      </p>

      <div className={styles.layout} style={{ marginBlockStart: "var(--space-6)" }}>
        <div style={{ display: "grid", gap: "var(--space-5)" }}>
          {error && <Alert tone="danger">{error}</Alert>}
          {reviewed && (
            <Alert tone="warning" title="بررسی محلی کامل شد">
              سرویس ثبت سفارش، استعلام حمل و درگاه پرداخت متصل نیستند؛ سفارشی ایجاد نشد و مبلغی پرداخت نگردید.{" "}
              <Link href="/order-confirmation" style={{ fontWeight: 800, textDecoration: "underline" }}>
                مشاهده نمونه صفحه تأیید
              </Link>
            </Alert>
          )}

          <section className={styles.panel}>
            <h2>۱. نشانی تحویل</h2>
            <div className={styles.optionGrid}>
              {DEMO_ADDRESSES.map((address) => (
                <label
                  key={address.id}
                  className={[styles.optionCard, addressId === address.id ? styles.optionCardActive : ""].join(" ")}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <input
                      type="radio"
                      name="delivery-address"
                      checked={addressId === address.id}
                      onChange={() => setAddressId(address.id)}
                      style={{ accentColor: "var(--brand)" }}
                    />
                    <strong>{address.title}</strong>
                    {address.isDefault && <Badge tone="brand">پیش‌فرض</Badge>}
                  </div>
                  <span>{address.recipient} · {address.province}، {address.city}</span>
                  <span>{address.line}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowNewAddress((value) => !value)}
              style={{ marginBlockStart: "var(--space-4)", color: "var(--brand)", fontWeight: 700, fontSize: "var(--text-sm)" }}
            >
              {showNewAddress ? "انصراف از نشانی جدید" : "+ افزودن نشانی جدید (اعتبارسنجی محلی)"}
            </button>

            {showNewAddress && (
              <div className={styles.formGrid} style={{ marginBlockStart: "var(--space-4)" }}>
                <Field label="عنوان نشانی" htmlFor="co-title" required>
                  <Input id="co-title" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
                </Field>
                <Field label="نام گیرنده" htmlFor="co-recipient" required>
                  <Input id="co-recipient" value={newRecipient} onChange={(event) => setNewRecipient(event.target.value)} />
                </Field>
                <Field label="شماره همراه" htmlFor="co-mobile" required>
                  <Input id="co-mobile" type="tel" inputMode="tel" value={newMobile} onChange={(event) => setNewMobile(event.target.value)} placeholder="۰۹۱۲۳۴۵۶۷۸۹" />
                </Field>
                <Field label="استان" htmlFor="co-province" required>
                  <Select id="co-province" value={newProvince} onChange={(event) => setNewProvince(event.target.value)}>
                    {PERSIAN_PROVINCES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </Select>
                </Field>
                <Field label="شهر" htmlFor="co-city" required>
                  <Input id="co-city" value={newCity} onChange={(event) => setNewCity(event.target.value)} />
                </Field>
                <Field label="کد پستی" htmlFor="co-postal" hint="۱۰ رقم">
                  <Input id="co-postal" inputMode="numeric" value={newPostal} onChange={(event) => setNewPostal(event.target.value)} />
                </Field>
                <div style={{ gridColumn: "1 / -1" }}>
                  <Field label="نشانی دقیق" htmlFor="co-line" required>
                    <Textarea id="co-line" value={newLine} onChange={(event) => setNewLine(event.target.value)} />
                  </Field>
                </div>
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <h2>۲. روش ارسال</h2>
            {coldChainRequired && (
              <Alert tone="info" title="کالای حساس به دما در سبد وجود دارد">
                برای خامه و شکلات، ارسال زنجیره سرد توصیه می‌شود؛ هزینه نهایی پس از استعلام حمل‌ونقل مشخص می‌شود.
              </Alert>
            )}
            <div className={styles.optionGrid} style={{ marginBlockStart: "var(--space-4)" }}>
              <label className={[styles.optionCard, shipping === "standard" ? styles.optionCardActive : ""].join(" ")}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input type="radio" name="shipping" checked={shipping === "standard"} onChange={() => setShipping("standard")} style={{ accentColor: "var(--brand)" }} />
                  <strong>ارسال استانداردباربری</strong>
                </div>
                <span>مناسب کالاهای خشک و بسته‌بندی‌شده · استعلام هزینه پس از ثبت درخواست</span>
              </label>
              <label className={[styles.optionCard, shipping === "cold_chain" ? styles.optionCardActive : ""].join(" ")}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input type="radio" name="shipping" checked={shipping === "cold_chain"} onChange={() => setShipping("cold_chain")} style={{ accentColor: "var(--brand)" }} />
                  <strong>ارسال زنجیره سرد</strong>
                </div>
                <span>برای لبنیات و شکلات · نیاز به هماهنگی ظرفیت و دمای حمل</span>
              </label>
            </div>
            <div style={{ marginBlockStart: "var(--space-4)" }}>
              <Field label="توضیحات تحویل و ارسال" htmlFor="co-note">
                <Textarea id="co-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="ساعات پذیرش، درب ورودی انبار یا نکات بسته‌بندی..." />
              </Field>
            </div>
          </section>

          <section className={styles.panel}>
            <h2>۳. روش پرداخت</h2>
            <div className={styles.optionGrid}>
              <label className={[styles.optionCard, payment === "transfer" ? styles.optionCardActive : ""].join(" ")}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input type="radio" name="payment" checked={payment === "transfer"} onChange={() => setPayment("transfer")} style={{ accentColor: "var(--brand)" }} />
                  <strong>پیش‌فاکتور و انتقال بانکی</strong>
                </div>
                <span>پس از تأیید سفارش و صدور پیش‌فاکتور رسمی (غیرفعال در پیش‌نمایش)</span>
              </label>
              <label className={[styles.optionCard, payment === "gateway" ? styles.optionCardActive : ""].join(" ")}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input type="radio" name="payment" checked={payment === "gateway"} onChange={() => setPayment("gateway")} style={{ accentColor: "var(--brand)" }} />
                  <strong>درگاه پرداخت آنلاین</strong>
                </div>
                <span>در انتظار اتصال سرویس پرداخت؛ هیچ تراکنشی انجام نمی‌شود</span>
              </label>
            </div>
          </section>
        </div>

        <aside className={styles.summary}>
          <h2 style={{ fontSize: "var(--text-lg)" }}>خلاصه پیش‌فاکتور</h2>
          <div className={styles.summaryRow}><span>تعداد اقلام</span><strong>{toPersianDigits(lines.length)}</strong></div>
          {lines.map((line) => (
            <div key={line.slug} className={styles.summaryRow} style={{ fontSize: "var(--text-xs)" }}>
              <span>{line.product.title} × {toPersianDigits(line.quantity)}</span>
              <strong>{formatToman(line.product.basePrice * line.quantity)}</strong>
            </div>
          ))}
          <div className={styles.summaryRow}><span>هزینه حمل</span><span>استعلام پس از ثبت</span></div>
          <div className={styles.summaryTotal}><span>برآورد محصولات</span><span>{formatToman(total)}</span></div>
          <button type="submit" className={buttonClasses("primary", "lg", true)}>بررسی و آماده‌سازی پیش‌فاکتور</button>
          <Link href="/cart" className={buttonClasses("secondary", "sm", true)}>بازگشت به سبد</Link>
          <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", textAlign: "center" }}>
            با ادامه، تنها اعتبارسنجی محلی انجام می‌شود و هیچ تعهد مالی ایجاد نمی‌گردد.
          </p>
        </aside>
      </div>
    </form>
  );
}
