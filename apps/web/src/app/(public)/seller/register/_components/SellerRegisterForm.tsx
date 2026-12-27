"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { PERSIAN_PROVINCES } from "@/lib/mock/workspace";
import {
  isValidEconomicCode,
  isValidIranianMobile,
  isValidIranianNationalId,
  isValidPostalCode,
  normalizeMobile,
  validatePassword,
} from "@/lib/validation/iranian";
import { formatIranianPhone, formatIranianPostalCode } from "@/lib/format/persian";
import styles from "../../../public-pages.module.css";

export function SellerRegisterForm() {
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [province, setProvince] = useState<string>(PERSIAN_PROVINCES[0]);
  const [city, setCity] = useState("");
  const [economicCode, setEconomicCode] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [validated, setValidated] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidated(false);
    if (businessName.trim().length < 3) return setError("نام کسب‌وکار باید حداقل ۳ کاراکتر باشد.");
    if (contactName.trim().length < 3) return setError("نام مسئول کسب‌وکار را وارد کنید.");
    if (!isValidIranianMobile(mobile)) return setError("شماره همراه معتبر ایرانی وارد کنید (۰۹۱۲۳۴۵۶۷۸۹).");
    const passwordError = validatePassword(password);
    if (passwordError) return setError(passwordError);
    if (city.trim().length < 2) return setError("نام شهر را وارد کنید.");
    if (economicCode && !isValidEconomicCode(economicCode)) return setError("کد اقتصادی باید ۱۱ رقم باشد.");
    if (nationalId && !isValidIranianNationalId(nationalId)) return setError("شناسه ملی یا کد ملی واردشده معتبر نیست.");
    if (postalCode && !isValidPostalCode(postalCode)) return setError("کد پستی باید ۱۰ رقم باشد.");
    setError(null);
    setValidated(true);
    setMobile(formatIranianPhone(normalizeMobile(mobile)));
    if (postalCode) setPostalCode(formatIranianPostalCode(postalCode));
  };

  return (
    <form className={styles.article} onSubmit={onSubmit} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {validated && (
        <Alert tone="warning" title="اعتبارسنجی محلی انجام شد">
          سرویس ثبت‌نام تأمین‌کننده و بازبینی مدارک هنوز متصل نشده است؛ درخواستی ثبت نشد و اطلاعاتی به سرور ارسال نگردید.{" "}
          <Link href="/seller/verification" style={{ textDecoration: "underline", fontWeight: 800 }}>مشاهده وضعیت پذیرش</Link>
        </Alert>
      )}
      <h2 style={{ marginBlockStart: 0 }}>اطلاعات کسب‌وکار و مسئول</h2>
      <div className={styles.formGrid} style={{ marginBlockStart: "var(--space-4)" }}>
        <Field label="نام رسمی کسب‌وکار" htmlFor="seller-business" required>
          <Input id="seller-business" value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="مثلاً کارگاه شیرینی ستاره" />
        </Field>
        <Field label="نام و نام خانوادگی مسئول" htmlFor="seller-contact" required>
          <Input id="seller-contact" value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="نام مسئول ارتباط" />
        </Field>
        <Field label="شماره همراه" htmlFor="seller-mobile" required hint="برای تأیید هویت و ارتباط با کسب‌وکار">
          <Input id="seller-mobile" type="tel" inputMode="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="۰۹۱۲۳۴۵۶۷۸۹" />
        </Field>
        <Field label="گذرواژه" htmlFor="seller-password" required hint="حداقل ۸ کاراکتر، شامل حرف و عدد">
          <Input id="seller-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        <Field label="استان" htmlFor="seller-province" required>
          <Select id="seller-province" value={province} onChange={(event) => setProvince(event.target.value)}>
            {PERSIAN_PROVINCES.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="شهر" htmlFor="seller-city" required>
          <Input id="seller-city" value={city} onChange={(event) => setCity(event.target.value)} placeholder="شهر محل فعالیت" />
        </Field>
        <Field label="کد اقتصادی" htmlFor="seller-economic" hint="اختیاری · ۱۱ رقم">
          <Input id="seller-economic" inputMode="numeric" value={economicCode} onChange={(event) => setEconomicCode(event.target.value)} />
        </Field>
        <Field label="شناسه ملی / کد ملی" htmlFor="seller-national" hint="اختیاری · ۱۰ رقم">
          <Input id="seller-national" inputMode="numeric" value={nationalId} onChange={(event) => setNationalId(event.target.value)} />
        </Field>
        <Field label="کد پستی" htmlFor="seller-postal" hint="اختیاری · ۱۰ رقم">
          <Input id="seller-postal" inputMode="numeric" value={postalCode} onChange={(event) => setPostalCode(event.target.value)} />
        </Field>
        <div />
        <div style={{ gridColumn: "1 / -1" }}>
          <Field label="توضیح درباره محصولات و فعالیت" htmlFor="seller-description">
            <Textarea
              id="seller-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="دسته کالاهایی که عرضه می‌کنید و ظرفیت تأمین..."
            />
          </Field>
        </div>
      </div>
      <div style={{ marginBlockStart: "var(--space-5)", display: "flex", flexWrap: "wrap", gap: "var(--space-3)", alignItems: "center" }}>
        <Button type="submit" variant="accent" size="lg">اعتبارسنجی اطلاعات تأمین‌کننده</Button>
        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
          پس از اتصال سرویس، مدارک صنفی برای بازبینی ارسال می‌شود.
        </span>
      </div>
    </form>
  );
}
