"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ClipboardEvent, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { Tabs } from "@/components/ui/Navigation";
import { Alert } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { AuthResult, OtpRequestResult } from "@/lib/api/contracts";
import { completeAuthNavigation } from "@/lib/auth/client-flow";
import { toPersianDigits } from "@/lib/format/persian";
import {
  PASSWORD_POLICY_HINT,
  isValidIranianMobile,
  isValidOtp,
  normalizeMobile,
  toAsciiDigits,
  validatePassword,
  validatePasswordErrors,
} from "@/lib/validation/iranian";
import styles from "../auth.module.css";

const OTP_LENGTH = 6;

function extractOtpDigits(value: string): string {
  return toAsciiDigits(value).replace(/\D/g, "").slice(0, OTP_LENGTH);
}

type OtpCodeInputProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
  ariaLabel?: string;
};

function OtpCodeInput({
  id,
  value,
  onChange,
  onComplete,
  disabled = false,
  error = false,
  autoFocus = false,
  ariaLabel = "کد تأیید ۶ رقمی",
}: OtpCodeInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const completedRef = useRef<string | null>(null);
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] ?? "");

  useEffect(() => {
    if (value.length !== OTP_LENGTH) {
      completedRef.current = null;
      return;
    }
    if (completedRef.current === value || disabled) return;
    completedRef.current = value;
    onComplete?.(value);
  }, [value, disabled, onComplete]);

  const focusIndex = (index: number) => {
    const el = inputsRef.current[Math.max(0, Math.min(OTP_LENGTH - 1, index))];
    el?.focus();
    el?.select();
  };

  const setDigits = (next: string[], focusAt?: number) => {
    const joined = next.join("").slice(0, OTP_LENGTH);
    onChange(joined);
    if (typeof focusAt === "number") {
      // focus after state update paint
      requestAnimationFrame(() => focusIndex(focusAt));
    }
  };

  const handleChange = (index: number, raw: string) => {
    const incoming = extractOtpDigits(raw);
    if (!incoming) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }
    const next = [...digits];
    // if user typed/pasted multiple chars into one field, distribute
    for (let i = 0; i < incoming.length && index + i < OTP_LENGTH; i++) {
      next[index + i] = incoming[i]!;
    }
    const nextFocus = Math.min(index + incoming.length, OTP_LENGTH - 1);
    setDigits(next, nextFocus);
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
        event.preventDefault();
        return;
      }
      if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next, index - 1);
        event.preventDefault();
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusIndex(index - 1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusIndex(index + 1);
      return;
    }
    if (event.key === "Delete") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
        event.preventDefault();
      }
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = extractOtpDigits(event.clipboardData.getData("text"));
    if (!pasted) return;
    event.preventDefault();
    const next = [...digits];
    for (let i = 0; i < pasted.length && index + i < OTP_LENGTH; i++) {
      next[index + i] = pasted[i]!;
    }
    const nextFocus = Math.min(index + pasted.length, OTP_LENGTH - 1);
    setDigits(next, nextFocus);
  };

  return (
    <div className={styles.otpInputs} dir="ltr" aria-label={ariaLabel} role="group">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          id={index === 0 ? id : `${id}-${index}`}
          className={styles.otpDigitInput}
          data-error={error ? "true" : "false"}
          data-filled={digit ? "true" : "false"}
          inputMode="numeric"
          type="text"
          pattern="[0-9]*"
          maxLength={1}
          autoComplete={index === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && index === 0}
          value={digit}
          disabled={disabled}
          aria-label={`رقم ${toPersianDigits(index + 1)}`}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          onFocus={(e) => e.currentTarget.select()}
        />
      ))}
    </div>
  );
}

function useWebOtp(onCode: (code: string) => void, enabled: boolean) {
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    onCodeRef.current = onCode;
  }, [onCode]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const nav = navigator as Navigator & {
      credentials?: {
        get: (options: CredentialRequestOptions) => Promise<Credential | null>;
      };
    };
    if (!nav.credentials || !("OTPCredential" in window)) return;
    const ac = new AbortController();
    nav.credentials
      .get({ otp: { transport: ["sms"] }, signal: ac.signal } as unknown as CredentialRequestOptions)
      .then((cred) => {
        const codeValue = (cred as (Credential & { code?: string }) | null)?.code;
        const code = typeof codeValue === "string" ? extractOtpDigits(codeValue) : "";
        if (code.length === OTP_LENGTH) onCodeRef.current(code);
      })
      .catch(() => {
        // ignore (unsupported / denied / aborted / timeout)
      });
    return () => ac.abort();
  }, [enabled]);
}

function useCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = (seconds: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSecondsLeft(Math.max(0, Math.ceil(seconds)));
    timerRef.current = setInterval(() => {
      setSecondsLeft((current) => {
        if (current <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          return 0;
        }
        return current - 1;
      });
    }, 1000);
  };

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  return { secondsLeft, start };
}

function normalizeIdentifierInput(raw: string): string {
  const trimmed = raw.trim();
  return isValidIranianMobile(trimmed) ? normalizeMobile(trimmed) : trimmed;
}

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

export function LoginForm({ adminOnly = false }: { adminOnly?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const reason = searchParams.get("reason");

  const [method, setMethod] = useState<string>("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpRequestedFor, setOtpRequestedFor] = useState<string | null>(null);
  const countdown = useCountdown();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [suspendedHint, setSuspendedHint] = useState(false);
  const otpVerifyInFlightRef = useRef(false);
  const lastAutoSubmittedOtpRef = useRef<string | null>(null);

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuspendedHint(false);
    setNotice(null);

    if (!identifier.trim()) {
      setError("شماره همراه یا ایمیل خود را وارد کنید.");
      return;
    }
    if (identifier.trim().includes("@") === false && !isValidIranianMobile(identifier)) {
      setError("شماره همراه معتبر ایرانی وارد کنید (۰۹۱۲۳۴۵۶۷۸۹) یا ایمیل خود را وارد نمایید.");
      return;
    }
    if (!password) {
      setError("گذرواژه را وارد کنید.");
      return;
    }

    setBusy(true);
    try {
      const result = await apiRequest<AuthResult>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: normalizeIdentifierInput(identifier),
          password,
        }),
      });
      setPassword("");
      await completeAuthNavigation(router, result, rawNext, {
        ...(adminOnly ? { defaultNext: "/admin" } : {}),
        adminOnly,
      });
    } catch (cause) {
      if (cause instanceof ApiError) {
        if (cause.code === "ACCOUNT_SUSPENDED") setSuspendedHint(true);
        if (cause.code === "ADMIN_ACCESS_DENIED") setSuspendedHint(false);
      }
      setError(errorMessage(cause, "ورود ناموفق بود. لطفاً دوباره تلاش کنید."));
      setBusy(false);
    }
  };

  const requestLoginOtp = async () => {
    setError(null);
    setNotice(null);
    if (!isValidIranianMobile(otpPhone)) {
      setError("شماره همراه معتبر ایرانی وارد کنید (۰۹۱۲۳۴۵۶۷۸۹).");
      return;
    }
    setBusy(true);
    try {
      const phone = normalizeMobile(otpPhone);
      const result = await apiRequest<OtpRequestResult>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone, purpose: "LOGIN" }),
      });
      setOtpRequestedFor(phone);
      setOtpPhone(phone);
      setOtpCode("");
      lastAutoSubmittedOtpRef.current = null;
      setNotice(result.message);
      countdown.start(result.resendAfterSeconds || 120);
    } catch (cause) {
      setError(errorMessage(cause, "ارسال کد با خطا مواجه شد."));
    } finally {
      setBusy(false);
    }
  };

  const verifyLoginOtpCode = async (codeOverride?: string) => {
    const rawCode = (codeOverride ?? otpCode).trim();
    const normalizedCode = extractOtpDigits(rawCode);
    if (otpVerifyInFlightRef.current || busy) return;
    setError(null);
    setSuspendedHint(false);
    if (!otpRequestedFor || normalizeMobile(otpPhone) !== otpRequestedFor) {
      setError("ابتدا برای همین شماره کد تأیید را درخواست کنید.");
      return;
    }
    if (!isValidOtp(normalizedCode)) {
      setError("کد تأیید باید ۶ رقم باشد.");
      return;
    }
    otpVerifyInFlightRef.current = true;
    setBusy(true);
    try {
      const result = await apiRequest<AuthResult>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ code: normalizedCode }),
      });
      await completeAuthNavigation(router, result, rawNext);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "ACCOUNT_SUSPENDED") setSuspendedHint(true);
      setError(errorMessage(cause, "تأیید کد با خطا مواجه شد."));
      setBusy(false);
      otpVerifyInFlightRef.current = false;
    }
  };

  const verifyLoginOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await verifyLoginOtpCode();
  };

  useWebOtp((code) => {
    if (method !== "otp" || !otpRequestedFor || busy || otpVerifyInFlightRef.current) return;
    setOtpCode(code);
    if (lastAutoSubmittedOtpRef.current === code) return;
    lastAutoSubmittedOtpRef.current = code;
    void verifyLoginOtpCode(code);
  }, method === "otp" && !!otpRequestedFor && !busy);

  return (
    <div className={styles.form} style={{ marginBlockStart: 0 }}>
      {reason === "mfa" && (
        <Alert tone="info">برای ادامه ابتدا وارد حساب کاربری خود شوید.</Alert>
      )}
      {!adminOnly && (
        <Tabs
          tabs={[
            { id: "password", label: "ورود با گذرواژه" },
            { id: "otp", label: "ورود با رمز پیامکی" },
          ]}
          active={method}
          onChange={(id) => {
            setMethod(id);
            setError(null);
            setNotice(null);
          }}
        />
      )}

      {adminOnly && (
        <Alert tone="info" title="ورود اختصاصی کارکنان و مدیران">
          حساب‌های مدیریتی و کارکنان فقط با گذرواژه و سپس کد اپلیکیشن احراز هویت دو مرحله‌ای وارد می‌شوند. ورود پیامکی برای حساب‌های مدیریتی غیرفعال است.
        </Alert>
      )}

      {error && <Alert tone="danger">{error}</Alert>}
      {suspendedHint && (
        <div style={{ fontSize: "var(--text-xs)" }}>
          <Link href="/suspended" style={{ color: "var(--brand)", fontWeight: 800 }}>
            مشاهده راهنمای حساب تعلیق‌شده ←
          </Link>
        </div>
      )}

      {(adminOnly || method === "password") ? (
        <form className={styles.form} style={{ marginBlockStart: 0 }} onSubmit={submitPassword} noValidate>
          <Field label={adminOnly ? "شماره همراه یا ایمیل مدیر" : "شماره همراه یا ایمیل"} htmlFor={adminOnly ? "admin-login-id" : "login-identifier"} required>
            <Input
              id={adminOnly ? "admin-login-id" : "login-identifier"}
              type="text"
              inputMode="text"
              autoComplete="username"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="۰۹۱۲۳۴۵۶۷۸۹ یا name@example.ir"
            />
          </Field>
          <Field label="گذرواژه" htmlFor={adminOnly ? "admin-login-password" : "login-password"} required>
            <Input
              id={adminOnly ? "admin-login-password" : "login-password"}
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••••••"
            />
          </Field>
          <div className={styles.metaRow}>
            <Link href="/forgot-password">فراموشی گذرواژه</Link>
            {!adminOnly && <Link href="/verify-otp">ورود با رمز یک‌بارمصرف</Link>}
          </div>
          <Button type="submit" size="lg" fullWidth variant={adminOnly ? "admin" : "primary"} disabled={busy}>
            {busy ? "در حال بررسی..." : adminOnly ? "ورود به فضای مدیریت" : "ورود به حساب"}
          </Button>
        </form>
      ) : (
        <form className={styles.form} style={{ marginBlockStart: 0 }} onSubmit={verifyLoginOtp} noValidate>
          {notice && <Alert tone="success">{notice}</Alert>}
          <Field label="شماره همراه" htmlFor="login-otp-mobile" required hint="رمز پیامکی برای حساب‌های کاربری عادی؛ حساب‌های مدیریتی با گذرواژه و MFA وارد می‌شوند.">
            <Input
              id="login-otp-mobile"
              type="tel"
              inputMode="tel"
              dir="ltr"
              autoComplete="tel"
              value={otpPhone}
              onChange={(event) => {
                setOtpPhone(event.target.value);
              }}
              placeholder="09123456789"
            />
          </Field>
          <Button
            type="button"
            variant="secondary"
            fullWidth
            disabled={busy || countdown.secondsLeft > 0}
            onClick={() => void requestLoginOtp()}
          >
            {countdown.secondsLeft > 0
              ? `ارسال مجدد کد پس از ${toPersianDigits(countdown.secondsLeft)} ثانیه`
              : otpRequestedFor
                ? "ارسال مجدد کد تأیید"
                : "دریافت رمز یک‌بارمصرف"}
          </Button>
          <Field
            label="کد ۶ رقمی پیامک‌شده"
            htmlFor="login-otp-code"
            required
            hint="با وارد کردن رقم ششم، ورود به‌صورت خودکار انجام می‌شود."
          >
            <OtpCodeInput
              id="login-otp-code"
              value={otpCode}
              onChange={(value) => {
                setOtpCode(value);
                if (error) setError(null);
                if (lastAutoSubmittedOtpRef.current && lastAutoSubmittedOtpRef.current !== value) {
                  lastAutoSubmittedOtpRef.current = null;
                }
              }}
              onComplete={(code) => {
                if (!busy && !otpVerifyInFlightRef.current) void verifyLoginOtpCode(code);
              }}
              disabled={busy || !otpRequestedFor}
              error={Boolean(error)}
              ariaLabel="کد ۶ رقمی ورود"
            />
          </Field>
          <Button type="submit" size="lg" fullWidth disabled={busy || !otpRequestedFor || extractOtpDigits(otpCode).length !== OTP_LENGTH}>
            {busy ? "در حال بررسی و ورود..." : "تأیید و ورود"}
          </Button>
        </form>
      )}

      <div className={styles.footerLinks}>
        {adminOnly ? (
          <>
            <Link href="/login">ورود کاربران عادی</Link>
            <Link href="/">صفحه اصلی</Link>
          </>
        ) : (
          <>
            <Link href="/register">ثبت‌نام حساب جدید</Link>
            <Link href="/seller/register">فروش در قنادچی</Link>
            <Link href="/admin/login">ورود مدیران</Link>
          </>
        )}
      </div>
      <p style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)", textAlign: "center", margin: 0, lineHeight: 1.8 }}>
        فضای کاری مقصد بر اساس نقش سیستمی، مجوزها و عضویت سازمانی تأییدشده در سرور تعیین می‌شود.
      </p>
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");

  const [step, setStep] = useState<"phone" | "details">("phone");
  const [mobile, setMobile] = useState("");
  const [confirmedPhone, setConfirmedPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const countdown = useCountdown();

  const requestRegisterOtp = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setError(null);
    setNotice(null);
    if (!isValidIranianMobile(mobile)) {
      setError("شماره همراه معتبر ایرانی وارد کنید (۰۹۱۲۳۴۵۶۷۸۹).");
      return;
    }
    setBusy(true);
    try {
      const phone = normalizeMobile(mobile);
      const result = await apiRequest<OtpRequestResult>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone, purpose: "REGISTER" }),
      });
      setConfirmedPhone(phone);
      setMobile(phone);
      setOtpCode("");
      setNotice(result.message);
      setStep("details");
      countdown.start(result.resendAfterSeconds || 120);
    } catch (cause) {
      setError(errorMessage(cause, "ارسال کد تأیید ناموفق بود."));
    } finally {
      setBusy(false);
    }
  };

  const passwordErrors = password ? validatePasswordErrors(password, { phone: confirmedPhone }) : [];

  const submitRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!isValidOtp(otpCode)) {
      setError("رمز تأیید باید ۶ رقم باشد.");
      return;
    }
    const passwordError = validatePassword(password, { phone: confirmedPhone });
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirm) {
      setError("تکرار گذرواژه با گذرواژه یکسان نیست.");
      return;
    }

    setBusy(true);
    try {
      const result = await apiRequest<AuthResult>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          code: toAsciiDigits(otpCode).replace(/\s/g, ""),
          password,
          ...(firstName.trim() ? { firstName: firstName.trim() } : {}),
          ...(lastName.trim() ? { lastName: lastName.trim() } : {}),
        }),
      });
      await completeAuthNavigation(router, result, rawNext);
    } catch (cause) {
      setError(errorMessage(cause, "ثبت‌نام با خطا مواجه شد. لطفاً اطلاعات را بررسی کنید."));
      setBusy(false);
    }
  };

  if (step === "phone") {
    return (
      <form className={styles.form} onSubmit={requestRegisterOtp} noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        <Alert tone="info" title="حساب کاربری استاندارد">
          ثبت‌نام عمومی فقط حساب کاربر عادی می‌سازد و دسترسی مدیریتی به هیچ حسابی در ثبت‌نام داده نمی‌شود. برای فعالیت فروشگاهی پس از ورود، مسیر ثبت تأمین‌کننده را دنبال کنید.
        </Alert>
        <Field label="شماره همراه" htmlFor="register-mobile" required hint="۱۱ رقم با ۰۹ آغاز شود؛ ارقام فارسی، عربی و انگلیسی پذیرفته می‌شود.">
          <Input
            id="register-mobile"
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="tel"
            value={mobile}
            onChange={(event) => setMobile(event.target.value)}
            placeholder="09123456789"
          />
        </Field>
        <Button type="submit" size="lg" fullWidth disabled={busy}>
          {busy ? "در حال ارسال کد..." : "دریافت رمز تأیید پیامکی"}
        </Button>
        <div className={styles.footerLinks}>
          <Link href="/login">ورود به حساب موجود</Link>
          <Link href="/seller/register">فروش در قنادچی</Link>
        </div>
      </form>
    );
  }

  return (
    <form className={styles.form} onSubmit={submitRegister} noValidate>
      {notice && <Alert tone="info">{notice}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}
      <div className={styles.metaRow}>
        <span>شماره تأییدشونده: <strong dir="ltr">{confirmedPhone}</strong></span>
        <button
          type="button"
          onClick={() => {
            setStep("phone");
            setPassword("");
            setOtpCode("");
            setError(null);
          }}
          style={{ background: "none", border: "none", font: "inherit", color: "var(--brand)", fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}
        >
          تغییر شماره
        </button>
      </div>

      <Field label="کد ۶ رقمی پیامک‌شده" htmlFor="register-otp" required hint="کد را می‌توانید تایپ یا جای‌گذاری کنید.">
        <OtpCodeInput
          id="register-otp"
          value={otpCode}
          onChange={(value) => {
            setOtpCode(value);
            if (error) setError(null);
          }}
          disabled={busy}
          error={Boolean(error && !isValidOtp(extractOtpDigits(otpCode)) && otpCode.length > 0)}
          ariaLabel="کد ۶ رقمی ثبت‌نام"
        />
      </Field>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={busy || countdown.secondsLeft > 0}
        onClick={() => void requestRegisterOtp()}
      >
        {countdown.secondsLeft > 0
          ? `ارسال مجدد پس از ${toPersianDigits(countdown.secondsLeft)} ثانیه`
          : "ارسال مجدد رمز تأیید"}
      </Button>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-3)" }}>
        <Field label="نام" htmlFor="register-firstname" hint="اختیاری">
          <Input
            id="register-firstname"
            autoComplete="given-name"
            maxLength={100}
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </Field>
        <Field label="نام خانوادگی" htmlFor="register-lastname" hint="اختیاری">
          <Input
            id="register-lastname"
            autoComplete="family-name"
            maxLength={100}
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </Field>
      </div>

      <Field label="گذرواژه" htmlFor="register-password" required hint={PASSWORD_POLICY_HINT}>
        <Input
          id="register-password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </Field>
      {passwordErrors.length > 0 && (
        <ul style={{ margin: 0, paddingInlineStart: "1.25rem", color: "var(--danger)", fontSize: "var(--text-xs)", lineHeight: 1.9 }}>
          {passwordErrors.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
      <Field label="تکرار گذرواژه" htmlFor="register-confirm" required>
        <Input
          id="register-confirm"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </Field>

      <Button type="submit" size="lg" fullWidth disabled={busy}>
        {busy ? "در حال ساخت حساب..." : "تأیید و ایجاد حساب"}
      </Button>
      <div className={styles.footerLinks}>
        <Link href="/login">ورود به حساب موجود</Link>
        <Link href="/forgot-password">فراموشی گذرواژه</Link>
      </div>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    const trimmed = identifier.trim();
    if (trimmed.length < 3) {
      setError("شماره همراه یا ایمیل ثبت‌شده خود را وارد کنید.");
      return;
    }
    if (!trimmed.includes("@") && !isValidIranianMobile(trimmed)) {
      setError("شماره همراه معتبر ایرانی وارد کنید (۰۹۱۲۳۴۵۶۷۸۹).");
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest<{ accepted: boolean; message: string }>("/auth/password/forgot", {
        method: "POST",
        body: JSON.stringify({ identifier: normalizeIdentifierInput(trimmed) }),
      });
      setSuccessMessage(result.message);
    } catch (cause) {
      setError(errorMessage(cause, "ثبت درخواست بازیابی با خطا مواجه شد. کمی بعد دوباره تلاش کنید."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {successMessage && (
        <Alert tone="success" title="درخواست ثبت شد">
          {successMessage}
        </Alert>
      )}
      <Field
        label="شماره همراه یا ایمیل ثبت‌شده"
        htmlFor="forgot-identifier"
        required
        hint="به دلایل امنیتی، پاسخ سرور برای همه شماره‌ها یکسان است و وجود یا نبودن حساب را لو نمی‌دهد."
      >
        <Input
          id="forgot-identifier"
          type="text"
          inputMode="text"
          autoComplete="username"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder="۰۹۱۲۳۴۵۶۷۸۹"
        />
      </Field>
      <Button type="submit" size="lg" fullWidth disabled={busy}>
        {busy ? "در حال ثبت درخواست..." : "ارسال پیامک بازیابی گذرواژه"}
      </Button>
      <div className={styles.footerLinks}>
        <Link href="/reset-password">دارم کد بازیابی و می‌خواهم گذرواژه را تغییر دهم</Link>
        <Link href="/login">بازگشت به ورود</Link>
      </div>
    </form>
  );
}

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get("token");

  const [manualToken, setManualToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [invalidToken, setInvalidToken] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const effectiveToken = (urlToken ?? manualToken).trim();

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInvalidToken(false);
    setSuccessMessage(null);

    if (effectiveToken.length < 10) {
      setError("توکن بازیابی معتبر در نشانی صفحه یافت نشد. لطفاً لینک کامل پیامک را باز کنید یا توکن را وارد نمایید.");
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirm) {
      setError("تکرار گذرواژه جدید با گذرواژه مطابقت ندارد.");
      return;
    }

    setBusy(true);
    try {
      const result = await apiRequest<{ success: boolean; message: string }>("/auth/password/reset", {
        method: "POST",
        body: JSON.stringify({ token: effectiveToken, password }),
      });
      setSuccessMessage(result.message);
      setPassword("");
      setConfirm("");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "RESET_TOKEN_INVALID") setInvalidToken(true);
      setError(errorMessage(cause, "تغییر گذرواژه ناموفق بود. لطفاً دوباره تلاش کنید."));
    } finally {
      setBusy(false);
    }
  };

  if (successMessage) {
    return (
      <div className={styles.form}>
        <Alert tone="success" title="گذرواژه تغییر کرد">
          {successMessage} به دلایل امنیتی همه نشست‌های قبلی شما پایان یافتند.
        </Alert>
        <Link href="/login" className={buttonClasses("primary", "lg", true)}>
          رفتن به صفحه ورود و ورود با گذرواژه جدید
        </Link>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {invalidToken && (
        <div style={{ fontSize: "var(--text-sm)" }}>
          <Link href="/forgot-password" style={{ color: "var(--brand)", fontWeight: 800 }}>
            درخواست لینک بازیابی جدید ←
          </Link>
        </div>
      )}
      {!urlToken && (
        <Field label="توکن بازیابی" htmlFor="reset-token" required hint="توکن ارسال‌شده در پیامک را وارد کنید یا لینک کامل را باز نمایید.">
          <Input
            id="reset-token"
            type="text"
            dir="ltr"
            value={manualToken}
            onChange={(event) => setManualToken(event.target.value)}
            autoComplete="off"
          />
        </Field>
      )}
      <Field label="گذرواژه جدید" htmlFor="reset-password" required hint={PASSWORD_POLICY_HINT}>
        <Input
          id="reset-password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </Field>
      <Field label="تکرار گذرواژه جدید" htmlFor="reset-confirm" required>
        <Input
          id="reset-confirm"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </Field>
      <Button type="submit" size="lg" fullWidth disabled={busy}>
        {busy ? "در حال تغییر گذرواژه..." : "ثبت گذرواژه جدید"}
      </Button>
      <div className={styles.footerLinks}>
        <Link href="/forgot-password">دریافت لینک جدید</Link>
        <Link href="/login">بازگشت به ورود</Link>
      </div>
    </form>
  );
}

export function VerifyOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");

  const [mobile, setMobile] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [otpRequestedFor, setOtpRequestedFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const countdown = useCountdown();
  const otpVerifyInFlightRef = useRef(false);
  const lastAutoSubmittedOtpRef = useRef<string | null>(null);

  const requestCode = async () => {
    if (!isValidIranianMobile(mobile)) {
      setError("شماره همراه معتبر ایرانی وارد کنید.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const phone = normalizeMobile(mobile);
      const result = await apiRequest<OtpRequestResult>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone, purpose: "LOGIN" }),
      });
      setOtpRequestedFor(phone);
      setMobile(phone);
      setOtpCode("");
      lastAutoSubmittedOtpRef.current = null;
      setNotice(result.message);
      countdown.start(result.resendAfterSeconds || 120);
    } catch (cause) {
      setError(errorMessage(cause, "ارسال کد با خطا مواجه شد."));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (codeOverride?: string) => {
    const normalizedCode = extractOtpDigits((codeOverride ?? otpCode).trim());
    if (otpVerifyInFlightRef.current || busy) return;
    setError(null);
    if (!otpRequestedFor || normalizeMobile(mobile) !== otpRequestedFor) {
      setError("شماره همراه تغییر کرده یا کدی درخواست نشده است؛ دوباره کد تأیید درخواست کنید.");
      return;
    }
    if (!isValidOtp(normalizedCode)) return setError("کد تأیید باید ۶ رقم باشد.");
    otpVerifyInFlightRef.current = true;
    setBusy(true);
    try {
      const result = await apiRequest<AuthResult>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ code: normalizedCode }),
      });
      await completeAuthNavigation(router, result, rawNext);
    } catch (cause) {
      setError(errorMessage(cause, "تأیید کد با خطا مواجه شد."));
      setBusy(false);
      otpVerifyInFlightRef.current = false;
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await verifyCode();
  };

  useWebOtp((code) => {
    if (!otpRequestedFor || busy || otpVerifyInFlightRef.current) return;
    setOtpCode(code);
    if (lastAutoSubmittedOtpRef.current === code) return;
    lastAutoSubmittedOtpRef.current = code;
    void verifyCode(code);
  }, !!otpRequestedFor && !busy);

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <Field
        label="شماره همراه"
        htmlFor="otp-mobile"
        required
        hint="حساب‌های مدیریتی (پشتیبانی، مالی، مدیر و...) مجاز به ورود پیامکی نیستند و باید از صفحه ورود مدیران استفاده کنند."
      >
        <Input
          id="otp-mobile"
          type="tel"
          inputMode="tel"
          dir="ltr"
          autoComplete="tel"
          value={mobile}
          onChange={(event) => {
            setMobile(event.target.value);
            if (otpRequestedFor && normalizeMobile(event.target.value) !== otpRequestedFor) {
              setOtpRequestedFor(null);
              setNotice(null);
            }
          }}
          placeholder="09123456789"
        />
      </Field>
      <Button type="button" variant="secondary" fullWidth disabled={busy || countdown.secondsLeft > 0} onClick={() => void requestCode()}>
        {countdown.secondsLeft > 0
          ? `ارسال مجدد کد پس از ${toPersianDigits(countdown.secondsLeft)} ثانیه`
          : otpRequestedFor
            ? "ارسال مجدد کد تأیید"
            : "دریافت کد تأیید"}
      </Button>
      <Field label="کد ۶ رقمی یک‌بارمصرف" htmlFor="otp-code" required hint="پس از تکمیل ۶ رقم، تأیید به‌صورت خودکار انجام می‌شود.">
        <OtpCodeInput
          id="otp-code"
          value={otpCode}
          onChange={(value) => {
            setOtpCode(value);
            if (error) setError(null);
            if (lastAutoSubmittedOtpRef.current && lastAutoSubmittedOtpRef.current !== value) {
              lastAutoSubmittedOtpRef.current = null;
            }
          }}
          onComplete={(code) => {
            if (!busy && !otpVerifyInFlightRef.current) void verifyCode(code);
          }}
          disabled={busy || !otpRequestedFor}
          error={Boolean(error)}
          ariaLabel="کد ۶ رقمی ورود"
        />
      </Field>
      <Button type="submit" size="lg" fullWidth disabled={busy || !otpRequestedFor || extractOtpDigits(otpCode).length !== OTP_LENGTH}>
        {busy ? "در حال بررسی و ورود..." : "تأیید کد و ورود"}
      </Button>
      <div className={styles.footerLinks}>
        <Link href="/forgot-password">بازیابی گذرواژه</Link>
        <Link href="/login">ورود با گذرواژه</Link>
      </div>
    </form>
  );
}
