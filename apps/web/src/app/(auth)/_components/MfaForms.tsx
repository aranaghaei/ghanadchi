"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { LoadingState } from "@/components/ui/Feedback";
import { RecoveryCodesPanel } from "@/components/security/RecoveryCodesPanel";
import { ApiError, apiRequest, clearCsrfMemory } from "@/lib/api/client";
import type { MeResponse, MfaStatusResponse } from "@/lib/api/contracts";
import { roleAwareNextPath, safeNextPath } from "@/lib/auth/redirect";
import { isValidOtp, toAsciiDigits } from "@/lib/validation/iranian";
import styles from "../auth.module.css";

const codeInputStyle = {
  textAlign: "center",
  fontSize: "1.35rem",
  letterSpacing: "0.35rem",
  fontWeight: 800,
} as const;

export { RecoveryCodesPanel };

export async function navigateAfterMfaSuccess(
  router: { replace: (href: string) => void; refresh: () => void },
  rawNext: string | null,
  defaultNext: string,
): Promise<void> {
  const me = await apiRequest<MeResponse>("/auth/me");
  if (me.mfa.pending) {
    router.replace(me.mfa.enrolled ? "/mfa/challenge" : `/mfa/enroll?next=${encodeURIComponent(safeNextPath(rawNext, defaultNext))}`);
    return;
  }
  router.replace(roleAwareNextPath(rawNext, me, defaultNext));
  router.refresh();
}

export async function logoutPendingSession(): Promise<void> {
  try {
    await apiRequest("/auth/logout", { method: "POST" });
  } catch {
    // Best effort: cookies are cleared by server when session exists.
  }
  clearCsrfMemory();
}

function isAuthExpiredError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return (
    error.status === 401 &&
    (error.code === "UNAUTHENTICATED" || error.code === "SESSION_EXPIRED" || error.code === "SESSION_REVOKED")
  );
}

export function MfaEnrollForm({ defaultNext = "/buyer" }: { defaultNext?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [mfaStatus, setMfaStatus] = useState<MfaStatusResponse | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [otpauthUri, setOtpauthUri] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [savedCodes, setSavedCodes] = useState(false);
  const [copySecretNotice, setCopySecretNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<MfaStatusResponse>("/auth/mfa/status")
      .then((status) => {
        if (!active) return;
        setMfaStatus(status);
        setStatusLoading(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (isAuthExpiredError(cause)) {
          router.push(`/login?next=${encodeURIComponent("/mfa/enroll")}`);
          return;
        }
        setStatusError(
          cause instanceof Error ? cause.message : "دریافت وضعیت احراز هویت دو مرحله‌ای ناموفق بود.",
        );
        setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const startEnrollment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setCopySecretNotice(null);
    setBusy(true);
    try {
      const result = await apiRequest<{ secret: string; otpauthUri: string }>("/auth/mfa/enroll", {
        method: "POST",
        body: JSON.stringify(currentPassword ? { currentPassword } : {}),
      });
      setSecret(result.secret);
      setOtpauthUri(result.otpauthUri);
      setCode("");
      setRecoveryCodes(null);
      setCurrentPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "شروع فعال‌سازی دو مرحله‌ای ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValidOtp(code)) {
      setError("کد اپلیکیشن باید ۶ رقم باشد.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const result = await apiRequest<{ verified: boolean; recoveryCodes: string[] }>(
        "/auth/mfa/enroll/verify",
        {
          method: "POST",
          body: JSON.stringify({ code: toAsciiDigits(code).replace(/\s/g, "") }),
        },
      );
      setSecret(null);
      setOtpauthUri(null);
      setRecoveryCodes(result.recoveryCodes);
      setCode("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تأیید کد اپلیکیشن ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  if (statusLoading) {
    return <LoadingState label="در حال بررسی وضعیت امنیتی حساب..." />;
  }

  if (statusError) {
    return (
      <div className={styles.form}>
        <Alert tone="danger" title="امکان نمایش فرم فعال‌سازی نیست">{statusError}</Alert>
        <Button type="button" fullWidth onClick={() => router.replace("/login")}>
          رفتن به صفحه ورود
        </Button>
      </div>
    );
  }

  if (recoveryCodes) {
    return (
      <div className={styles.form} style={{ marginBlockStart: 0 }}>
        <Alert tone="success" title="احراز هویت دو مرحله‌ای فعال شد">
          از این پس ورود به حساب علاوه بر گذرواژه یا رمز پیامکی، به کد اپلیکیشن احراز هویت نیاز دارد.
        </Alert>
        <RecoveryCodesPanel codes={recoveryCodes} confirmed={savedCodes} onConfirmChange={setSavedCodes} />
        {error && <Alert tone="danger">{error}</Alert>}
        <Button
          type="button"
          size="lg"
          fullWidth
          disabled={!savedCodes || busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await navigateAfterMfaSuccess(router, nextParam, defaultNext);
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : "هدایت به فضای کاری ناموفق بود.");
              setBusy(false);
            }
          }}
        >
          {busy ? "در حال ورود..." : "ادامه و ورود به فضای کاری"}
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.form} style={{ marginBlockStart: 0 }}>
      {mfaStatus?.enrolled && (
        <Alert tone="info" title="احراز هویت دو مرحله‌ای از قبل فعال است">
          {mfaStatus.mfaPending
            ? "برای تغییر کلید فعلی ابتدا باید در چالش دو مرحله‌ای تأیید کنید."
            : "با ثبت مجدد کلید جدید، کدهای بازیابی قبلی باطل شده و کدهای جدید صادر می‌شوند."}
          {mfaStatus.mfaPending && (
            <div style={{ marginBlockStart: "0.5rem" }}>
              <Link href="/mfa/challenge" style={{ fontWeight: 800, color: "var(--brand)" }}>
                رفتن به تأیید کد اپلیکیشن ←
              </Link>
            </div>
          )}
        </Alert>
      )}
      {mfaStatus?.required && !mfaStatus.enrolled && (
        <Alert tone="info" title="فعال‌سازی دو مرحله‌ای برای حساب شما الزامی است">
          برای محافظت از حساب‌های مدیریتی یا حساب‌های دارای دو مرحله‌ای، تکمیل این مرحله پیش از ورود به فضای کاری الزامی است.
        </Alert>
      )}
      {error && <Alert tone="danger">{error}</Alert>}

      {!secret ? (
        <form className={styles.form} style={{ marginBlockStart: 0 }} onSubmit={startEnrollment}>
          <ol style={{ margin: 0, paddingInlineStart: "1.4rem", fontSize: "var(--text-sm)", lineHeight: 2, color: "var(--foreground-muted)" }}>
            <li>اپلیکیشن احراز هویت (مانند Aegis، Google Authenticator یا ۱Password) را روی تلفن خود باز کنید.</li>
            <li>کلید مخفی را در مرحله بعد به‌صورت دستی در اپلیکیشن وارد کنید.</li>
            <li>کد ۶ رقمی تولیدشده را برای فعال‌سازی و دریافت کدهای بازیابی وارد نمایید.</li>
          </ol>
          <Field
            label={mfaStatus?.enrolled ? "گذرواژه فعلی (برای جایگزینی کلید فعال)" : "گذرواژه فعلی (اختیاری)"}
            htmlFor="mfa-enroll-password"
            hint="در صورت جایگزینی کلید فعال، وارد کردن گذرواژه فعلی (یا تأیید تازه دو مرحله‌ای) الزامی است."
          >
            <Input
              id="mfa-enroll-password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </Field>
          <Button type="submit" size="lg" fullWidth disabled={busy}>
            {busy ? "در حال آماده‌سازی کلید..." : "ساخت کلید احراز هویت دو مرحله‌ای"}
          </Button>
        </form>
      ) : (
        <form className={styles.form} onSubmit={verifyCode}>
          <Alert tone="info" title="کلید مخفی را در اپلیکیشن خود وارد کنید">
            این کلید فقط برای همین مرحله صادر شده است. آن را به‌صورت دستی وارد کنید؛ هرگز آن را با کسی به اشتراک نگذارید.
          </Alert>
          <div
            dir="ltr"
            style={{
              padding: "var(--space-4)",
              background: "var(--brand-soft)",
              color: "var(--brand-dark)",
              borderRadius: "var(--radius-md)",
              fontFamily: "monospace",
              fontWeight: 900,
              fontSize: "1.1rem",
              letterSpacing: "0.1em",
              textAlign: "center",
              wordBreak: "break-all",
              userSelect: "all",
            }}
          >
            {secret.match(/.{1,4}/g)?.join(" ") ?? secret}
          </div>
          {copySecretNotice && <Alert tone="info">{copySecretNotice}</Alert>}
          <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(secret);
                  setCopySecretNotice("کلید مخفی کپی شد.");
                } catch {
                  setCopySecretNotice("کپی خودکار در دسترس نیست؛ کلید را دستی یادداشت کنید.");
                }
              }}
            >
              کپی کلید مخفی
            </Button>
            {otpauthUri && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(otpauthUri);
                    setCopySecretNotice("نشانی otpauth کپی شد.");
                  } catch {
                    setCopySecretNotice("کپی خودکار در دسترس نیست.");
                  }
                }}
              >
                کپی نشانی otpauth://
              </Button>
            )}
          </div>
          <Field label="کد ۶ رقمی اپلیکیشن" htmlFor="mfa-enroll-code" required hint="کد ۶ رقمی نمایش‌داده‌شده برای حساب قنادچی را وارد کنید.">
            <Input
              id="mfa-enroll-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={7}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="123456"
              style={codeInputStyle}
            />
          </Field>
          <Button type="submit" size="lg" fullWidth disabled={busy}>
            {busy ? "در حال تأیید..." : "تأیید و دریافت کدهای بازیابی"}
          </Button>
          <Button type="button" variant="ghost" fullWidth disabled={busy} onClick={() => { setSecret(null); setOtpauthUri(null); setError(null); }}>
            بازگشت به مرحله قبل
          </Button>
        </form>
      )}
      <div className={styles.footerLinks}>
        <Link href="/">صفحه اصلی</Link>
        <Link href="/buyer/security">تنظیمات امنیتی حساب</Link>
      </div>
    </div>
  );
}

export function MfaChallengeForm({
  defaultNext = "/buyer",
  loginPath,
}: {
  defaultNext?: string;
  loginPath?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targetLoginPath = loginPath ?? (defaultNext === "/admin" ? "/admin/login" : "/login");
  const safeNext = safeNextPath(nextParam, defaultNext);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValidOtp(code)) {
      setError("کد اپلیکیشن باید ۶ رقم باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/auth/mfa/challenge", {
        method: "POST",
        body: JSON.stringify({ code: toAsciiDigits(code).replace(/\s/g, "") }),
      });
      await navigateAfterMfaSuccess(router, nextParam, defaultNext);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "ACCOUNT_SUSPENDED") {
        router.replace("/suspended");
        return;
      }
      if (isAuthExpiredError(cause)) {
        router.replace(targetLoginPath);
        return;
      }
      setError(cause instanceof Error ? cause.message : "تأیید کد اپلیکیشن ناموفق بود.");
      setBusy(false);
    }
  };

  return (
    <div className={styles.form} style={{ marginBlockStart: 0 }}>
      {error && <Alert tone="danger">{error}</Alert>}
      <form className={styles.form} style={{ marginBlockStart: 0 }} onSubmit={submit}>
        <Field label="کد ۶ رقمی اپلیکیشن احراز هویت" htmlFor="mfa-challenge-code" required hint="کد تولیدشده در اپلیکیشن احراز هویت خود را وارد کنید.">
          <Input
            id="mfa-challenge-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={7}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="123456"
            autoFocus
            style={codeInputStyle}
          />
        </Field>
        <Button type="submit" size="lg" fullWidth disabled={busy}>
          {busy ? "در حال بررسی..." : "تأیید و ورود"}
        </Button>
      </form>
      <div className={styles.footerLinks}>
        <Link href={`/mfa/recovery?next=${encodeURIComponent(safeNext)}`}>استفاده از کد بازیابی</Link>
        <Link href={targetLoginPath}>بازگشت به ورود</Link>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        fullWidth
        disabled={loggingOut}
        onClick={async () => {
          setLoggingOut(true);
          await logoutPendingSession();
          router.push(targetLoginPath);
        }}
      >
        {loggingOut ? "در حال خروج..." : "خروج از این حساب و ورود با حساب دیگر"}
      </Button>
    </div>
  );
}

export function MfaRecoveryForm({
  defaultNext = "/buyer",
  loginPath,
}: {
  defaultNext?: string;
  loginPath?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const targetLoginPath = loginPath ?? (defaultNext === "/admin" ? "/admin/login" : "/login");
  const safeNext = safeNextPath(nextParam, defaultNext);

  const [recoveryCode, setRecoveryCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatRecoveryInput = (raw: string): string => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    return clean.length > 5 ? `${clean.slice(0, 5)}-${clean.slice(5)}` : clean;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formatted = formatRecoveryInput(recoveryCode);
    if (formatted.replace("-", "").length !== 10) {
      setError("کد بازیابی معتبر ۱۰ کاراکتری را وارد کنید (نمونه: ABCDE-23456).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/auth/mfa/challenge", {
        method: "POST",
        body: JSON.stringify({ recoveryCode: formatted }),
      });
      await navigateAfterMfaSuccess(router, nextParam, defaultNext);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "ACCOUNT_SUSPENDED") {
        router.replace("/suspended");
        return;
      }
      if (isAuthExpiredError(cause)) {
        router.replace(targetLoginPath);
        return;
      }
      setError(cause instanceof Error ? cause.message : "کد بازیابی معتبر نیست یا قبلاً استفاده شده است.");
      setBusy(false);
    }
  };

  return (
    <div className={styles.form} style={{ marginBlockStart: 0 }}>
      {error && <Alert tone="danger">{error}</Alert>}
      <Alert tone="warning" title="کد بازیابی یک‌بارمصرف است">
        هر کد بازیابی پس از استفاده باطل می‌شود. ورود با کد بازیابی به شما اجازه انجام عملیات حساس (مانند تغییر نقش یا بازنشانی MFA دیگران) را بدون تأیید تازه اپلیکیشن نمی‌دهد.
      </Alert>
      <form className={styles.form} style={{ marginBlockStart: 0 }} onSubmit={submit}>
        <Field label="کد بازیابی" htmlFor="mfa-recovery-code" required hint="۱۰ کاراکتر انگلیسی و عدد، به شکل XXXXX-XXXXX">
          <Input
            id="mfa-recovery-code"
            dir="ltr"
            maxLength={12}
            value={recoveryCode}
            onChange={(event) => setRecoveryCode(formatRecoveryInput(event.target.value))}
            placeholder="ABCDE-23456"
            style={{ textAlign: "center", fontFamily: "monospace", fontSize: "1.2rem", letterSpacing: "0.12em", fontWeight: 800 }}
            autoComplete="off"
          />
        </Field>
        <Button type="submit" size="lg" fullWidth disabled={busy}>
          {busy ? "در حال بررسی..." : "ورود با کد بازیابی"}
        </Button>
      </form>
      <div className={styles.footerLinks}>
        <Link href={`/mfa/challenge?next=${encodeURIComponent(safeNext)}`}>ورود کد اپلیکیشن احراز هویت</Link>
        <Link href={targetLoginPath}>بازگشت به ورود</Link>
      </div>
    </div>
  );
}
