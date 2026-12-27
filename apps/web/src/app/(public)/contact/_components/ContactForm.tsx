"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { isValidIranianMobile, normalizeMobile } from "@/lib/validation/iranian";
import { formatIranianPhone } from "@/lib/format/persian";
import styles from "../../public-pages.module.css";

export function ContactForm() {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [topic, setTopic] = useState("استعلام کالا و تأمین");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [validated, setValidated] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidated(false);
    if (name.trim().length < 2) {
      setError("لطفاً نام و نام خانوادگی خود را به‌درستی وارد کنید.");
      return;
    }
    if (!isValidIranianMobile(mobile)) {
      setError("شماره همراه باید ۱۱ رقم ایرانی و با ۰۹ آغاز شود.");
      return;
    }
    if (message.trim().length < 10) {
      setError("متن پیام حداقل ۱۰ کاراکتر باشد.");
      return;
    }
    setError(null);
    setValidated(true);
    setMobile(formatIranianPhone(normalizeMobile(mobile)));
  };

  return (
    <form className={styles.article} onSubmit={onSubmit} noValidate>
      <h2 style={{ marginBlockStart: 0 }}>ارسال پیام</h2>
      {error && <Alert tone="danger">{error}</Alert>}
      {validated && (
        <Alert tone="warning" title="پیام فقط اعتبارسنجی شد">
          سرویس ارسال پیام و ثبت تیکت هنوز متصل نشده است؛ داده‌ای به بک‌اند ارسال نشد و این پیام ذخیره نمی‌شود.
        </Alert>
      )}
      <div className={styles.formGrid} style={{ marginBlockStart: "var(--space-4)" }}>
        <Field label="نام و نام خانوادگی" htmlFor="contact-name" required>
          <Input id="contact-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="مثلاً سارا محمدی" />
        </Field>
        <Field label="شماره همراه" htmlFor="contact-mobile" required hint="۱۱ رقم، مثلاً ۰۹۱۲۳۴۵۶۷۸۹">
          <Input
            id="contact-mobile"
            type="tel"
            inputMode="tel"
            value={mobile}
            onChange={(event) => setMobile(event.target.value)}
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
          />
        </Field>
        <Field label="موضوع پیام" htmlFor="contact-topic" required>
          <Select id="contact-topic" value={topic} onChange={(event) => setTopic(event.target.value)}>
            <option>استعلام کالا و تأمین</option>
            <option>همکاری به‌عنوان تأمین‌کننده</option>
            <option>پشتیبانی سفارش</option>
            <option>پیشنهاد و بازخورد</option>
          </Select>
        </Field>
        <div />
        <div style={{ gridColumn: "1 / -1" }}>
          <Field label="متن پیام" htmlFor="contact-message" required>
            <Textarea
              id="contact-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="جزئیات درخواست یا استعلام خود را بنویسید..."
            />
          </Field>
        </div>
      </div>
      <div style={{ marginBlockStart: "var(--space-5)" }}>
        <Button type="submit" size="lg">بررسی و آماده‌سازی پیام</Button>
      </div>
    </form>
  );
}
