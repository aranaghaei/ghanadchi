"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/Feedback";
import { Field, Input, Textarea } from "@/components/ui/Form";
import { Alert, PageTitle } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import styles from "@/components/workspace/workspace.module.css";

type BusinessProfile = {
  organization: {
    id: string; name: string; legalName: string | null; type: string; status: string;
    nationalId: string | null; registrationNo: string | null; economicCode: string | null;
    description: string | null; website: string | null; email: string | null; phone: string | null;
  };
  membership: { role: string };
};

export default function BuyerBusinessPage() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [form, setForm] = useState({
    name: "", legalName: "", nationalId: "", registrationNo: "", economicCode: "",
    description: "", website: "", email: "", phone: "",
  });

  useEffect(() => {
    let active = true;
    apiRequest<BusinessProfile>("/buyer/profile")
      .then((result) => {
        if (!active) return;
        const org = result.organization;
        setForm({
          name: org.name ?? "", legalName: org.legalName ?? "", nationalId: org.nationalId ?? "",
          registrationNo: org.registrationNo ?? "", economicCode: org.economicCode ?? "",
          description: org.description ?? "", website: org.website ?? "", email: org.email ?? "", phone: org.phone ?? "",
        });
        setCanEdit(["OWNER", "ADMIN"].includes(result.membership.role));
        setLoaded(true);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof ApiError ? cause.message : "دریافت اطلاعات کسب‌وکار ناموفق بود."); });
    return () => { active = false; };
  }, []);

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (form.name.trim().length < 2) { setError("نام سازمان را وارد کنید."); return; }
    if (form.nationalId && !/^\d{10}$/.test(form.nationalId)) { setError("شناسه ملی باید ۱۰ رقم باشد."); return; }
    setBusy(true);
    try {
      await apiRequest("/buyer/profile/business", {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name.trim(), legalName: form.legalName.trim(), nationalId: form.nationalId.trim(),
          registrationNo: form.registrationNo.trim(), economicCode: form.economicCode.trim(),
          description: form.description.trim(), website: form.website.trim(), email: form.email.trim(), phone: form.phone.trim(),
        }),
      });
      setSuccess("اطلاعات کسب‌وکار ذخیره شد.");
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "ذخیره اطلاعات کسب‌وکار ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  if (!loaded && !error) return <LoadingState label="در حال دریافت اطلاعات کسب‌وکار..." />;
  if (!loaded && error) return <Alert tone="danger">{error}</Alert>;

  return (
    <div className={styles.stack}>
      <PageTitle eyebrow="پروفایل خریدار · کسب‌وکار" title="اطلاعات کسب‌وکار" description="اطلاعات حقوقی و تماس سازمان خود را ویرایش کنید. این اطلاعات برای فاکتور و اسناد استفاده می‌شود." />
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      {!canEdit && <Alert tone="warning">فقط مالک یا مدیر سازمان می‌تواند اطلاعات کسب‌وکار را تغییر دهد.</Alert>}
      <form className={styles.panel} onSubmit={submit} noValidate>
        <div className={styles.formGrid}>
          <Field label="نام سازمان" htmlFor="biz-name"><Input id="biz-name" value={form.name} disabled={!canEdit} onChange={(event) => update("name", event.target.value)} /></Field>
          <Field label="نام حقوقی" htmlFor="biz-legal"><Input id="biz-legal" value={form.legalName} disabled={!canEdit} onChange={(event) => update("legalName", event.target.value)} /></Field>
          <Field label="شناسه ملی (۱۰ رقم)" htmlFor="biz-national"><Input id="biz-national" dir="ltr" value={form.nationalId} disabled={!canEdit} onChange={(event) => update("nationalId", event.target.value)} /></Field>
          <Field label="شماره ثبت" htmlFor="biz-reg"><Input id="biz-reg" dir="ltr" value={form.registrationNo} disabled={!canEdit} onChange={(event) => update("registrationNo", event.target.value)} /></Field>
          <Field label="کد اقتصادی" htmlFor="biz-eco"><Input id="biz-eco" dir="ltr" value={form.economicCode} disabled={!canEdit} onChange={(event) => update("economicCode", event.target.value)} /></Field>
          <Field label="نشانی وب‌سایت" htmlFor="biz-web"><Input id="biz-web" dir="ltr" value={form.website} disabled={!canEdit} onChange={(event) => update("website", event.target.value)} /></Field>
          <Field label="ایمیل" htmlFor="biz-email"><Input id="biz-email" type="email" dir="ltr" value={form.email} disabled={!canEdit} onChange={(event) => update("email", event.target.value)} /></Field>
          <Field label="تلفن" htmlFor="biz-phone"><Input id="biz-phone" dir="ltr" value={form.phone} disabled={!canEdit} onChange={(event) => update("phone", event.target.value)} /></Field>
        </div>
        <Field label="توضیحات" htmlFor="biz-desc"><Textarea id="biz-desc" rows={3} value={form.description} disabled={!canEdit} onChange={(event) => update("description", event.target.value)} /></Field>
        <div className={styles.actionRow}>
          <Button type="submit" disabled={busy || !canEdit}>{busy ? "در حال ذخیره..." : "ذخیره تغییرات"}</Button>
        </div>
      </form>
    </div>
  );
}
