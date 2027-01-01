"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Form";
import { Badge, LoadingState } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { apiRequest } from "@/lib/api/client";
import type { AuthUser, MeResponse } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { roleLabel } from "@/lib/auth/permissions";
import { formatIranianPhone, formatIranianPostalCode } from "@/lib/format/persian";
import { PERSIAN_PROVINCES } from "@/lib/mock/workspace";
import {
  isValidIranianMobile,
  isValidPostalCode,
  normalizeMobile,
} from "@/lib/validation/iranian";
import styles from "@/components/workspace/workspace.module.css";

const LOCAL_ONLY = "سرویس ذخیره حساب متصل نیست؛ این فرم تنها اعتبارسنجی محلی انجام داد و داده‌ای ارسال یا ذخیره نشد.";

export function PersonalInfoForm() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [account, setAccount] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<MeResponse>("/auth/me")
      .then((me) => {
        if (!active) return;
        if (me.mfa.pending) {
          const target = me.mfa.enrolled ? "/mfa/challenge" : "/mfa/enroll";
          router.push(`${target}?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        setAccount(me.user);
        setFirstName(me.user.firstName ?? "");
        setLastName(me.user.lastName ?? "");
        setDisplayName(me.user.displayName ?? "");
        setLoaded(true);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (redirectOnSessionSecurityError(cause)) return;
        setLoadError(cause instanceof Error ? cause.message : "دریافت اطلاعات پروفایل ناموفق بود.");
      });
    return () => {
      active = false;
    };
  }, [router]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (firstName.trim().length > 100 || lastName.trim().length > 100 || displayName.trim().length > 160) {
      setError("طول فیلدهای نام یا نام نمایشی از حد مجاز بیشتر است.");
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest<{ user: AuthUser }>("/auth/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          displayName: displayName.trim(),
        }),
      });
      setAccount(result.user);
      setFirstName(result.user.firstName ?? "");
      setLastName(result.user.lastName ?? "");
      setDisplayName(result.user.displayName ?? "");
      setSuccess("اطلاعات شخصی شما در سرور ذخیره شد و در گزارش فعالیت‌ها ثبت گردید.");
      router.refresh();
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause)) return;
      setError(cause instanceof Error ? cause.message : "ذخیره اطلاعات شخصی ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  if (!loaded && !loadError) {
    return (
      <section className={styles.panel}>
        <LoadingState label="در حال دریافت اطلاعات پروفایل از سرور..." />
      </section>
    );
  }

  if (loadError) {
    return (
      <section className={styles.panel}>
        <Alert tone="danger">{loadError}</Alert>
      </section>
    );
  }

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>ویرایش اطلاعات شخصی</h2>
          <p className={styles.panelSubtitle}>تغییرات مستقیماً در حساب کاربری شما در سرور ذخیره می‌شوند.</p>
        </div>
        <Badge tone="info">{roleLabel(account?.platformRole ?? "USER")}</Badge>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      <div className={styles.formGrid}>
        <Field label="نام" htmlFor="personal-firstname" hint="حداکثر ۱۰۰ نویسه">
          <Input id="personal-firstname" maxLength={100} value={firstName} onChange={(event) => setFirstName(event.target.value)} />
        </Field>
        <Field label="نام خانوادگی" htmlFor="personal-lastname" hint="حداکثر ۱۰۰ نویسه">
          <Input id="personal-lastname" maxLength={100} value={lastName} onChange={(event) => setLastName(event.target.value)} />
        </Field>
        <Field label="نام نمایشی" htmlFor="personal-displayname" hint="نامی که در سربرگ فضای کاری نمایش داده می‌شود">
          <Input id="personal-displayname" maxLength={160} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </Field>
        <Field label="شماره همراه" hint="شماره همراه تأییدشده فقط از طریق فرآیندهای احراز هویت قابل تغییر است">
          <Input id="personal-mobile" type="tel" dir="ltr" value={account?.phone ? formatIranianPhone(account.phone) : ""} readOnly disabled />
        </Field>
        <Field label="ایمیل" hint="برای تغییر ایمیل با پشتیبانی در تماس باشید">
          <Input id="personal-email" type="email" dir="ltr" value={account?.email ?? ""} readOnly disabled placeholder="ثبت نشده" />
        </Field>
      </div>
      <div className={styles.actionRow}>
        <Button type="submit" disabled={busy}>{busy ? "در حال ذخیره..." : "ذخیره تغییرات"}</Button>
        <Link href="/buyer/security" className={buttonClasses("secondary", "md")}>امنیت حساب و گذرواژه</Link>
      </div>
    </form>
  );
}

export function BusinessInfoForm() {
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("قنادی و شیرینی‌پزی");
  const [economicCode, setEconomicCode] = useState("");
  const [province, setProvince] = useState<string>(PERSIAN_PROVINCES[0]);
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setChecked(false);
    if (businessName.trim().length < 3) return setError("نام کسب‌وکار را وارد کنید.");
    if (city.trim().length < 2) return setError("شهر فعالیت را وارد کنید.");
    if (economicCode && !/^\d{11}$/.test(economicCode)) return setError("کد اقتصادی باید ۱۱ رقم باشد.");
    if (postalCode && !isValidPostalCode(postalCode)) return setError("کد پستی باید ۱۰ رقم باشد.");
    setError(null);
    setChecked(true);
    if (postalCode) setPostalCode(formatIranianPostalCode(postalCode));
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}><h2 className={styles.panelTitle}>اطلاعات کسب‌وکار</h2></div>
      {error && <Alert tone="danger">{error}</Alert>}
      {checked && <Alert tone="warning" title="اعتبارسنجی محلی">{LOCAL_ONLY}</Alert>}
      <div className={styles.formGrid}>
        <Field label="نام کسب‌وکار" htmlFor="biz-name" required>
          <Input id="biz-name" value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="مثلاً قنادی نگار" />
        </Field>
        <Field label="نوع فعالیت" htmlFor="biz-type" required>
          <Select id="biz-type" value={businessType} onChange={(event) => setBusinessType(event.target.value)}>
            <option>قنادی و شیرینی‌پزی</option>
            <option>نانوایی و پخت صنعتی</option>
            <option>کارگاه تولیدی شیرینی</option>
            <option>رستوران و کافی‌شاپ</option>
            <option>پخش و توزیع مواد اولیه</option>
          </Select>
        </Field>
        <Field label="کد اقتصادی" htmlFor="biz-economic" hint="اختیاری · ۱۱ رقم">
          <Input id="biz-economic" inputMode="numeric" value={economicCode} onChange={(event) => setEconomicCode(event.target.value)} />
        </Field>
        <Field label="استان" htmlFor="biz-province" required>
          <Select id="biz-province" value={province} onChange={(event) => setProvince(event.target.value)}>
            {PERSIAN_PROVINCES.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="شهر" htmlFor="biz-city" required>
          <Input id="biz-city" value={city} onChange={(event) => setCity(event.target.value)} />
        </Field>
        <Field label="کد پستی" htmlFor="biz-postal" hint="اختیاری · ۱۰ رقم">
          <Input id="biz-postal" inputMode="numeric" value={postalCode} onChange={(event) => setPostalCode(event.target.value)} />
        </Field>
      </div>
      <div className={styles.actionRow}><Button type="submit">بررسی اطلاعات کسب‌وکار</Button></div>
    </form>
  );
}

export function AddressForm() {
  const [title, setTitle] = useState("");
  const [recipient, setRecipient] = useState("");
  const [mobile, setMobile] = useState("");
  const [province, setProvince] = useState<string>(PERSIAN_PROVINCES[0]);
  const [city, setCity] = useState("");
  const [line, setLine] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setChecked(false);
    if (title.trim().length < 2 || recipient.trim().length < 2 || city.trim().length < 2 || line.trim().length < 5) {
      return setError("عنوان، گیرنده، شهر و نشانی دقیق را کامل کنید.");
    }
    if (!isValidIranianMobile(mobile)) return setError("شماره همراه گیرنده معتبر نیست.");
    if (postalCode && !isValidPostalCode(postalCode)) return setError("کد پستی باید ۱۰ رقم باشد.");
    setError(null);
    setChecked(true);
    setMobile(formatIranianPhone(normalizeMobile(mobile)));
    if (postalCode) setPostalCode(formatIranianPostalCode(postalCode));
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>افزودن نشانی تحویل</h2>
        <p className={styles.panelSubtitle}>اعتبارسنجی قالب ایرانی پیش از اتصال سرویس نشانی‌ها</p>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {checked && <Alert tone="warning" title="نشانی ذخیره نشد">{LOCAL_ONLY}</Alert>}
      <div className={styles.formGrid}>
        <Field label="عنوان نشانی" htmlFor="addr-title" required>
          <Input id="addr-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً انبار اصلی" />
        </Field>
        <Field label="نام گیرنده" htmlFor="addr-recipient" required>
          <Input id="addr-recipient" value={recipient} onChange={(event) => setRecipient(event.target.value)} />
        </Field>
        <Field label="شماره همراه" htmlFor="addr-mobile" required>
          <Input id="addr-mobile" type="tel" inputMode="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="۰۹۱۲۳۴۵۶۷۸۹" />
        </Field>
        <Field label="استان" htmlFor="addr-province" required>
          <Select id="addr-province" value={province} onChange={(event) => setProvince(event.target.value)}>
            {PERSIAN_PROVINCES.map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
        </Field>
        <Field label="شهر" htmlFor="addr-city" required>
          <Input id="addr-city" value={city} onChange={(event) => setCity(event.target.value)} />
        </Field>
        <Field label="کد پستی" htmlFor="addr-postal" hint="۱۰ رقم">
          <Input id="addr-postal" inputMode="numeric" value={postalCode} onChange={(event) => setPostalCode(event.target.value)} />
        </Field>
        <div style={{ gridColumn: "1 / -1" }}>
          <Field label="نشانی دقیق" htmlFor="addr-line" required>
            <Input id="addr-line" value={line} onChange={(event) => setLine(event.target.value)} placeholder="خیابان، پلاک، طبقه و توضیحات ورودی" />
          </Field>
        </div>
      </div>
      <div className={styles.actionRow}><Button type="submit">اعتبارسنجی نشانی</Button></div>
    </form>
  );
}

type BuyerSettingsResponse = {
  personal: { language: string; calendar: string; notifyOrderStatus: boolean; notifyPromotions: boolean; notifySms: boolean };
  organization: { notifyOrderEvents: boolean; notifySettlementEvents: boolean; requireOrderApproval: boolean };
  organizationInfo: { id: string; name: string; role: string; canManageOrganization: boolean };
  message?: string;
};

export function SettingsForm() {
  const [data, setData] = useState<BuyerSettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<BuyerSettingsResponse>("/buyer/settings")
      .then((result) => { if (active) setData(result); })
      .catch((cause: unknown) => {
        if (!active) return;
        setLoadError(cause instanceof Error ? cause.message : "دریافت تنظیمات ناموفق بود.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!data) return;
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const payload = data.organizationInfo.canManageOrganization
        ? { personal: data.personal, organization: data.organization }
        : { personal: data.personal };
      const result = await apiRequest<BuyerSettingsResponse>("/buyer/settings", { method: "PATCH", body: JSON.stringify(payload) });
      setData(result);
      setSuccess(result.message ?? "تنظیمات در سرور ذخیره شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ذخیره تنظیمات ناموفق بود.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <section className={styles.panel}><LoadingState label="در حال دریافت تنظیمات از سرور..." /></section>;
  }
  if (loadError || !data) {
    return <section className={styles.panel}><Alert tone="danger">{loadError ?? "تنظیمات دریافت نشد."}</Alert></section>;
  }

  const setPersonal = (patch: Partial<BuyerSettingsResponse["personal"]>) =>
    setData((current) => current ? { ...current, personal: { ...current.personal, ...patch } } : current);
  const setOrg = (patch: Partial<BuyerSettingsResponse["organization"]>) =>
    setData((current) => current ? { ...current, organization: { ...current.organization, ...patch } } : current);
  const orgEditable = data.organizationInfo.canManageOrganization;

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>تنظیمات شخصی و سازمانی</h2>
          <p className={styles.panelSubtitle}>تنظیمات شخصی برای حساب شما و تنظیمات سازمانی برای کسب‌وکار «{data.organizationInfo.name}» ذخیره می‌شود.</p>
        </div>
        <Badge tone="info">نقش سازمانی: {data.organizationInfo.role}</Badge>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <h3 style={{ fontSize: "var(--text-base)", marginBlock: "var(--space-4) var(--space-2)" }}>تنظیمات شخصی</h3>
      <div className={styles.formGrid}>
        <Field label="زبان" htmlFor="set-language">
          <Select id="set-language" value={data.personal.language} onChange={(event) => setPersonal({ language: event.target.value })}>
            <option value="fa">فارسی</option>
            <option value="en">English</option>
          </Select>
        </Field>
        <Field label="تقویم" htmlFor="set-calendar">
          <Select id="set-calendar" value={data.personal.calendar} onChange={(event) => setPersonal({ calendar: event.target.value })}>
            <option value="jalali">شمسی (جلالی)</option>
            <option value="gregorian">میلادی</option>
          </Select>
        </Field>
      </div>
      <div style={{ display: "grid", gap: "var(--space-3)", marginBlockStart: "var(--space-3)" }}>
        {([
          { key: "notifyOrderStatus", label: "اعلان وضعیت سفارش‌ها و ارسال" },
          { key: "notifyPromotions", label: "اعلان پیشنهادهای کالا و پله‌های قیمتی" },
          { key: "notifySms", label: "ارسال پیامک برای رویدادهای مهم" },
        ] as const).map((option) => (
          <label key={option.key} style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "var(--text-sm)" }}>
            <input type="checkbox" checked={data.personal[option.key]} onChange={(event) => setPersonal({ [option.key]: event.target.checked })} style={{ accentColor: "var(--workspace-accent, var(--brand))" }} />
            {option.label}
          </label>
        ))}
      </div>

      <h3 style={{ fontSize: "var(--text-base)", marginBlock: "var(--space-6) var(--space-2)" }}>تنظیمات سازمانی</h3>
      {!orgEditable && (
        <Alert tone="info">فقط مالک یا مدیر سازمان می‌تواند تنظیمات سازمانی را تغییر دهد؛ این مقادیر برای شما قابل مشاهده است.</Alert>
      )}
      <div style={{ display: "grid", gap: "var(--space-3)", marginBlockStart: "var(--space-3)" }}>
        {([
          { key: "notifyOrderEvents", label: "اعلان رویدادهای سفارش سازمان" },
          { key: "notifySettlementEvents", label: "اعلان رویدادهای تسویه و مالی" },
          { key: "requireOrderApproval", label: "نیاز به تأیید مدیر برای ثبت سفارش" },
        ] as const).map((option) => (
          <label key={option.key} style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "var(--text-sm)" }}>
            <input type="checkbox" checked={data.organization[option.key]} disabled={!orgEditable} onChange={(event) => setOrg({ [option.key]: event.target.checked })} style={{ accentColor: "var(--workspace-accent, var(--brand))" }} />
            {option.label}
          </label>
        ))}
      </div>

      <div className={styles.actionRow}>
        <Button type="submit" disabled={saving}>{saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}</Button>
      </div>
    </form>
  );
}
