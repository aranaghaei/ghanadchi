"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { ADMIN_VERIFICATION_QUEUE } from "@/lib/mock/workspace";
import { toLatinDigits, toPersianDigits } from "@/lib/format/persian";
import styles from "@/components/workspace/workspace.module.css";

type Decision = "pending" | "approved" | "rejected";

const DECISION_LABELS: Record<Decision, string> = {
  pending: "در انتظار بازبینی",
  approved: "تأییدشده (محلی)",
  rejected: "ردشده (محلی)",
};

export function VerificationQueueTool() {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>صف بازبینی احراز هویت (شبیه‌سازی محلی)</h2>
        <p className={styles.panelSubtitle}>انتخاب وضعیت تنها در حافظه همین صفحه است و برای کسب‌وکاری پیام یا وضعیت رسمی صادر نمی‌کند.</p>
      </div>
      <div style={{ display: "grid", gap: "var(--space-3)" }}>
        {ADMIN_VERIFICATION_QUEUE.map((item) => {
          const decision = decisions[item.id] ?? "pending";
          return (
            <article key={item.id} style={{ display: "grid", gap: "var(--space-3)", padding: "var(--space-4)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <div>
                  <strong>{item.name}</strong>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", marginBlockStart: "0.25rem" }}>
                    {item.city} · ارسال نمونه: {item.submittedAt} · {toPersianDigits(item.documents)} سند نمونه
                  </p>
                </div>
                <Badge tone={decision === "approved" ? "success" : decision === "rejected" ? "danger" : "warning"}>
                  {DECISION_LABELS[decision]}
                </Badge>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
                <Button size="sm" variant="primary" onClick={() => setDecisions((current) => ({ ...current, [item.id]: "approved" }))}>
                  علامت تأیید محلی
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setDecisions((current) => ({ ...current, [item.id]: "rejected" }))}>
                  علامت رد محلی
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDecisions((current) => ({ ...current, [item.id]: "pending" }))}>
                  بازگشت به انتظار
                </Button>
              </div>
            </article>
          );
        })}
      </div>
      <div style={{ marginBlockStart: "var(--space-4)" }}>
        <Alert tone="warning" title="بدون اثر رسمی">
          هیچ درخواستی تأیید یا رد نشد، وضعیتی ذخیره نگردید و اطلاع‌رسانی به تأمین‌کننده ارسال نشد.
        </Alert>
      </div>
    </section>
  );
}

export function PlatformSettingsForm() {
  const [commission, setCommission] = useState("۵");
  const [reviewSla, setReviewSla] = useState("۴۸");
  const [lowStockThreshold, setLowStockThreshold] = useState("۲۰");
  const [check, setCheck] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCheck(false);
    const percent = Number(toLatinDigits(commission));
    const hours = Number(toLatinDigits(reviewSla));
    const threshold = Number(toLatinDigits(lowStockThreshold));
    if (!Number.isFinite(percent) || percent < 0 || percent > 30) return setError("درصد کارمزد باید بین ۰ و ۳۰ باشد.");
    if (!Number.isFinite(hours) || hours < 1 || hours > 720) return setError("مهلت بازبینی باید بین ۱ و ۷۲۰ ساعت باشد.");
    if (!Number.isFinite(threshold) || threshold < 1) return setError("آستانه هشدار موجودی باید مثبت باشد.");
    setError(null);
    setCheck(true);
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>پارامترهای نمایشی پلتفرم</h2>
        <p className={styles.panelSubtitle}>بررسی محدوده مقادیر پیش از پیاده‌سازی تنظیمات سمت سرور</p>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {check && <Alert tone="warning" title="تنظیماتی ذخیره نشد">سرویس تنظیمات پلتفرم متصل نیست و مقادیر فوق اعمال نشدند.</Alert>}
      <div className={styles.formGrid}>
        <Field label="درصد کارمزد نمونه" htmlFor="admin-commission" hint="بین ۰ و ۳۰">
          <Input id="admin-commission" inputMode="numeric" value={commission} onChange={(event) => setCommission(event.target.value)} />
        </Field>
        <Field label="مهلت بازبینی مدارک (ساعت)" htmlFor="admin-sla" hint="بین ۱ و ۷۲۰">
          <Input id="admin-sla" inputMode="numeric" value={reviewSla} onChange={(event) => setReviewSla(event.target.value)} />
        </Field>
        <Field label="آستانه هشدار موجودی" htmlFor="admin-threshold">
          <Input id="admin-threshold" inputMode="numeric" value={lowStockThreshold} onChange={(event) => setLowStockThreshold(event.target.value)} />
        </Field>
        <Field label="واحد پول و تقویم" htmlFor="admin-locale">
          <Select id="admin-locale" disabled>
            <option>تومان · تقویم جلالی · فارسی (RTL)</option>
          </Select>
        </Field>
      </div>
      <div className={styles.actionRow}><Button type="submit" variant="accent">بررسی مقادیر تنظیمات</Button></div>
    </form>
  );
}
