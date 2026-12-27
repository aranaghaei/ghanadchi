"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { Badge, LoadingState } from "@/components/ui/Feedback";
import { Alert } from "@/components/ui/Surface";
import { Modal } from "@/components/ui/Overlay";
import { useStepUp } from "@/components/security/StepUpDialog";
import { RecoveryCodesPanel } from "@/components/security/RecoveryCodesPanel";
import { ApiError, apiRequest, clearCsrfMemory } from "@/lib/api/client";
import type { MeResponse, MfaStatusResponse, SessionItem } from "@/lib/api/contracts";
import { redirectOnSessionSecurityError } from "@/lib/auth/client-flow";
import { PRIVILEGED_PLATFORM_ROLES, roleLabel } from "@/lib/auth/permissions";
import { formatJalaliDateTime, formatIranianPhone, toPersianDigits } from "@/lib/format/persian";
import {
  PASSWORD_POLICY_HINT,
  isValidOtp,
  toAsciiDigits,
  validatePassword,
  validatePasswordErrors,
} from "@/lib/validation/iranian";
import styles from "@/components/workspace/workspace.module.css";

type ActionVariant = "primary" | "seller" | "admin";

function describeUserAgent(userAgent: string | null): string {
  if (!userAgent) return "دستگاه نامشخص";
  const browser =
    /Edg\//.test(userAgent) ? "Edge" :
    /OPR\//.test(userAgent) ? "Opera" :
    /Chrome\//.test(userAgent) ? "Chrome" :
    /Firefox\//.test(userAgent) ? "Firefox" :
    /Safari\//.test(userAgent) ? "Safari" : "مرورگر وب";
  const os =
    /Windows/i.test(userAgent) ? "ویندوز" :
    /Android/i.test(userAgent) ? "اندروید" :
    /iPhone|iPad|iOS/i.test(userAgent) ? "iOS" :
    /Mac OS X|Macintosh/i.test(userAgent) ? "macOS" :
    /Linux/i.test(userAgent) ? "لینوکس" : "سیستم‌عامل نامشخص";
  return `${browser} روی ${os}`;
}

function authMethodLabel(method: string | null): string {
  if (method === "PASSWORD") return "گذرواژه";
  if (method === "OTP") return "رمز پیامکی";
  return method || "—";
}

export function AccountSecurityPanel({
  buttonVariant = "primary",
  showProfileLink = true,
}: {
  buttonVariant?: ActionVariant;
  showProfileLink?: boolean;
}) {
  const router = useRouter();
  const { withStepUp, stepUpDialog } = useStepUp();

  const [me, setMe] = useState<MeResponse | null>(null);
  const [mfaStatus, setMfaStatus] = useState<MfaStatusResponse | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  const [enrollPassword, setEnrollPassword] = useState("");
  const [enrollSecret, setEnrollSecret] = useState<string | null>(null);
  const [enrollUri, setEnrollUri] = useState<string | null>(null);
  const [enrollCode, setEnrollCode] = useState("");
  const [enrollBusy, setEnrollBusy] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [newRecoveryCodes, setNewRecoveryCodes] = useState<string[] | null>(null);
  const [savedCodes, setSavedCodes] = useState(false);
  const [mfaNotice, setMfaNotice] = useState<string | null>(null);
  const [secretCopied, setSecretCopied] = useState<string | null>(null);

  const [disableModalOpen, setDisableModalOpen] = useState(false);
  const [disableBusy, setDisableBusy] = useState(false);

  const [sessionBusyId, setSessionBusyId] = useState<string | null>(null);
  const [sessionsNotice, setSessionsNotice] = useState<string | null>(null);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [meResult, statusResult, sessionsResult] = await Promise.all([
        apiRequest<MeResponse>("/auth/me"),
        apiRequest<MfaStatusResponse>("/auth/mfa/status"),
        apiRequest<{ sessions: SessionItem[] }>("/auth/sessions"),
      ]);
      if (meResult.mfa.pending) {
        const target = meResult.mfa.enrolled ? "/mfa/challenge" : "/mfa/enroll";
        router.push(`${target}?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setMe(meResult);
      setMfaStatus(statusResult);
      setSessions(sessionsResult.sessions);
      setLoadError(null);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause)) return;
      setLoadError(cause instanceof Error ? cause.message : "بارگذاری اطلاعات امنیتی ناموفق بود.");
    } finally {
      setInitialLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-triggered data loading updates request state.
    void loadAll();
  }, [loadAll]);

  const retryLoad = async () => {
    setInitialLoading(true);
    setLoadError(null);
    await loadAll();
  };

  const submitPasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordNotice(null);
    if (!currentPassword) {
      setPasswordError("گذرواژه فعلی را وارد کنید.");
      return;
    }
    const passwordContext = {
      ...(me?.user.email !== undefined ? { email: me.user.email } : {}),
      ...(me?.user.phone !== undefined ? { phone: me.user.phone } : {}),
    };
    const policyError = validatePassword(newPassword, passwordContext);
    if (policyError) {
      setPasswordError(policyError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("تکرار گذرواژه جدید مطابقت ندارد.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("گذرواژه جدید باید با گذرواژه فعلی متفاوت باشد.");
      return;
    }

    setPasswordBusy(true);
    try {
      const result = await apiRequest<{ message: string }>("/auth/password/change", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordNotice(`${result.message} نشست فعلی شما به‌صورت امن ادامه می‌یابد.`);
      await loadAll();
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause)) return;
      setPasswordError(cause instanceof Error ? cause.message : "تغییر گذرواژه ناموفق بود.");
    } finally {
      setPasswordBusy(false);
    }
  };

  const startEnrollment = async () => {
    setEnrollError(null);
    setMfaNotice(null);
    setEnrollBusy(true);
    try {
      const result = await withStepUp(() =>
        apiRequest<{ secret: string; otpauthUri: string }>("/auth/mfa/enroll", {
          method: "POST",
          body: JSON.stringify(enrollPassword ? { currentPassword: enrollPassword } : {}),
        }),
      );
      setEnrollSecret(result.secret);
      setEnrollUri(result.otpauthUri);
      setEnrollPassword("");
      setEnrollCode("");
      setNewRecoveryCodes(null);
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause)) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") {
        setEnrollError(null);
        return;
      }
      setEnrollError(cause instanceof Error ? cause.message : "شروع فعال‌سازی دو مرحله‌ای ناموفق بود.");
    } finally {
      setEnrollBusy(false);
    }
  };

  const verifyEnrollment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEnrollError(null);
    if (!isValidOtp(enrollCode)) {
      setEnrollError("کد اپلیکیشن باید ۶ رقم باشد.");
      return;
    }
    setEnrollBusy(true);
    try {
      const result = await apiRequest<{ verified: boolean; recoveryCodes: string[] }>(
        "/auth/mfa/enroll/verify",
        {
          method: "POST",
          body: JSON.stringify({ code: toAsciiDigits(enrollCode).replace(/\s/g, "") }),
        },
      );
      setEnrollSecret(null);
      setEnrollUri(null);
      setEnrollCode("");
      setSavedCodes(false);
      setNewRecoveryCodes(result.recoveryCodes);
      await loadAll();
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause)) return;
      setEnrollError(cause instanceof Error ? cause.message : "تأیید کد اپلیکیشن ناموفق بود.");
    } finally {
      setEnrollBusy(false);
    }
  };

  const disableMfa = async () => {
    setDisableBusy(true);
    setMfaNotice(null);
    setEnrollError(null);
    try {
      const result = await withStepUp(() =>
        apiRequest<{ success: boolean; message: string }>("/auth/mfa/disable", { method: "POST" }),
      );
      setDisableModalOpen(false);
      setEnrollSecret(null);
      setMfaNotice(`${result.message} نشست‌های دیگر نیز به دلایل امنیتی پایان یافتند.`);
      await loadAll();
    } catch (cause) {
      setDisableModalOpen(false);
      if (redirectOnSessionSecurityError(cause)) return;
      if (cause instanceof ApiError && cause.code === "STEP_UP_CANCELLED") return;
      setEnrollError(cause instanceof Error ? cause.message : "غیرفعال‌سازی احراز هویت دو مرحله‌ای ناموفق بود.");
    } finally {
      setDisableBusy(false);
    }
  };

  const revokeSession = async (item: SessionItem) => {
    setSessionBusyId(item.id);
    setSessionsError(null);
    setSessionsNotice(null);
    try {
      await apiRequest(`/auth/sessions/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      if (item.current) {
        clearCsrfMemory();
        router.push("/login");
        return;
      }
      setSessions((current) => current.filter((entry) => entry.id !== item.id));
      setSessionsNotice("نشست انتخاب‌شده از فهرست دستگاه‌های فعال خارج شد.");
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause)) return;
      setSessionsError(cause instanceof Error ? cause.message : "پایان نشست ناموفق بود.");
    } finally {
      setSessionBusyId(null);
    }
  };

  const logoutAll = async () => {
    setSessionBusyId("all");
    setSessionsError(null);
    try {
      await apiRequest("/auth/logout-all", { method: "POST" });
      clearCsrfMemory();
      router.push("/login");
    } catch (cause) {
      if (redirectOnSessionSecurityError(cause)) return;
      setSessionsError(cause instanceof Error ? cause.message : "خروج از همه نشست‌ها ناموفق بود.");
      setSessionBusyId(null);
    }
  };

  if (initialLoading) {
    return <LoadingState label="در حال بارگذاری وضعیت امنیتی حساب و نشست‌ها..." />;
  }

  if (loadError && !me) {
    return (
      <Alert tone="danger" title="امکان بارگذاری اطلاعات امنیتی نیست">
        <p style={{ marginBlock: "0.5rem 1rem" }}>{loadError}</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void retryLoad()}>
          تلاش مجدد
        </Button>
      </Alert>
    );
  }

  const isPrivileged = me ? PRIVILEGED_PLATFORM_ROLES.has(me.platformRole) : false;
  const passwordErrors = newPassword ? validatePasswordErrors(newPassword, { ...(me?.user.email !== undefined ? { email: me.user.email } : {}), ...(me?.user.phone !== undefined ? { phone: me.user.phone } : {}) }) : [];

  return (
    <div className={styles.stack}>
      {loadError && <Alert tone="warning">{loadError}</Alert>}

      {/* Account summary */}
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>خلاصه امنیتی حساب</h2>
            <p className={styles.panelSubtitle}>اطلاعات زنده از سرور احراز هویت قنادچی</p>
          </div>
          <Badge tone={mfaStatus?.enrolled ? "success" : isPrivileged ? "danger" : "warning"}>
            {mfaStatus?.enrolled ? "احراز هویت دو مرحله‌ای فعال" : "احراز هویت دو مرحله‌ای غیرفعال"}
          </Badge>
        </div>
        <div className={styles.detailList}>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>نقش سیستمی</span>
            <strong>{roleLabel(me?.platformRole ?? "USER")}</strong>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>شماره همراه تأییدشده</span>
            <strong dir="ltr">{me?.user.phone ? formatIranianPhone(me.user.phone) : "ثبت نشده"}</strong>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>ایمیل</span>
            <strong dir="ltr">{me?.user.email || "ثبت نشده"}</strong>
          </div>
          <div className={styles.detailRow}>
            <span className={styles.detailLabel}>الزام دو مرحله‌ای</span>
            <strong>{isPrivileged ? "الزامی برای نقش مدیریتی شما" : mfaStatus?.enrolled ? "فعال برای ورودهای بعدی" : "اختیاری"}</strong>
          </div>
          {mfaStatus?.enrolled && (
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>کدهای بازیابی باقی‌مانده</span>
              <strong>{toPersianDigits(mfaStatus.remainingRecoveryCodes)} کد</strong>
            </div>
          )}
          {me?.session.expiresAt && (
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>پایان اعتبار مطلق این نشست</span>
              <strong>{formatJalaliDateTime(me.session.expiresAt)}</strong>
            </div>
          )}
        </div>
        {showProfileLink && (
          <div className={styles.actionRow}>
            <Link href="/buyer/profile/personal" className={buttonClasses("secondary", "sm")}>
              ویرایش نام و اطلاعات پروفایل
            </Link>
          </div>
        )}
      </section>

      {/* Password change */}
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>تغییر گذرواژه</h2>
            <p className={styles.panelSubtitle}>
              پس از تغییر گذرواژه، تمام نشست‌های دیگر شما باطل می‌شوند و نشست فعلی امن روی این دستگاه تمدید می‌شود.
            </p>
          </div>
        </div>
        <form onSubmit={submitPasswordChange} noValidate style={{ display: "grid", gap: "var(--space-4)" }}>
          {passwordError && <Alert tone="danger">{passwordError}</Alert>}
          {passwordNotice && <Alert tone="success">{passwordNotice}</Alert>}
          <div className={styles.formGrid}>
            <Field label="گذرواژه فعلی" htmlFor="account-current-password" required>
              <Input
                id="account-current-password"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </Field>
            <div />
            <Field label="گذرواژه جدید" htmlFor="account-new-password" required hint={PASSWORD_POLICY_HINT}>
              <Input
                id="account-new-password"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </Field>
            <Field label="تکرار گذرواژه جدید" htmlFor="account-confirm-password" required>
              <Input
                id="account-confirm-password"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </Field>
          </div>
          {passwordErrors.length > 0 && (
            <ul style={{ margin: 0, paddingInlineStart: "1.25rem", color: "var(--danger)", fontSize: "var(--text-xs)", lineHeight: 1.9 }}>
              {passwordErrors.map((item) => <li key={item}>{item}</li>)}
            </ul>
          )}
          <div className={styles.actionRow}>
            <Button type="submit" variant={buttonVariant} disabled={passwordBusy}>
              {passwordBusy ? "در حال تغییر..." : "ثبت گذرواژه جدید"}
            </Button>
            <Link href="/forgot-password" className={buttonClasses("secondary", "md")}>
              فراموشی گذرواژه
            </Link>
          </div>
        </form>
      </section>

      {/* MFA management */}
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>احراز هویت دومرحله‌ای (اپلیکیشن TOTP)</h2>
            <p className={styles.panelSubtitle}>
              محافظت لایه دوم با اپلیکیشن احراز هویت و کدهای بازیابی یک‌بارمصرف؛ ورود پیامکی جایگزین MFA نمی‌شود.
            </p>
          </div>
          <Badge tone={mfaStatus?.enrolled ? "success" : "neutral"}>
            {mfaStatus?.enrolled ? "فعال" : mfaStatus?.status === "PENDING" ? "آغازشده و ناتمام" : "غیرفعال"}
          </Badge>
        </div>

        <div style={{ display: "grid", gap: "var(--space-4)" }}>
          {mfaNotice && <Alert tone="success">{mfaNotice}</Alert>}
          {enrollError && <Alert tone="danger">{enrollError}</Alert>}
          {isPrivileged && (
            <Alert tone="info">
              به دلیل نقش «{roleLabel(me?.platformRole ?? "")}» استفاده از احراز هویت دومرحله‌ای برای حساب شما اجباری است و قابل غیرفعال‌سازی نیست.
            </Alert>
          )}

          {!mfaStatus?.enrolled && (
            <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--foreground-muted)", lineHeight: 1.9 }}>
              برای افزایش امنیت حساب، کلید TOTP بسازید و آن را در اپلیکیشن احراز هویت (مانند Aegis یا Google Authenticator) وارد کنید. پس از فعال‌سازی، ورود به حساب علاوه بر گذرواژه به کد اپلیکیشن نیاز خواهد داشت.
            </p>
          )}

          {newRecoveryCodes && (
            <div>
              <RecoveryCodesPanel codes={newRecoveryCodes} confirmed={savedCodes} onConfirmChange={setSavedCodes} />
              <div className={styles.actionRow}>
                <Button
                  type="button"
                  variant={buttonVariant}
                  disabled={!savedCodes}
                  onClick={() => {
                    setNewRecoveryCodes(null);
                                  setEnrollPassword("");
                    setMfaNotice("احراز هویت دومرحله‌ای فعال شد و کدهای بازیابی آماده استفاده هستند.");
                  }}
                >
                  ذخیره کردم — بستن و ادامه
                </Button>
              </div>
            </div>
          )}

          {!newRecoveryCodes && !enrollSecret && (
            <div className={styles.formGrid}>
              <Field
                label={mfaStatus?.enrolled ? "گذرواژه فعلی (برای جایگزینی کلید فعال)" : "گذرواژه فعلی (اختیاری)"}
                htmlFor="security-enroll-password"
                hint={
                  mfaStatus?.enrolled
                    ? "یا گذرواژه فعلی را وارد کنید یا با کد تازه اپلیکیشن (تأیید اضافی) جایگزینی را تأیید کنید."
                    : "اگر گذرواژه دارید وارد کنید؛ در غیر این صورت بدون وارد کردن ادامه دهید."
                }
              >
                <Input
                  id="security-enroll-password"
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  value={enrollPassword}
                  onChange={(event) => setEnrollPassword(event.target.value)}
                />
              </Field>
            </div>
          )}

          {enrollSecret && (
            <form onSubmit={verifyEnrollment} style={{ display: "grid", gap: "var(--space-4)" }} noValidate>
              <Alert tone="info" title="کلید مخفی را در اپلیکیشن احراز هویت وارد کنید">
                این کلید را به‌صورت دستی در اپلیکیشن وارد کنید و کد ۶ رقمی تولیدشده را در کادر پایین بنویسید. کلید قبلی تا تکمیل تأیید باطل نمی‌شود.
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
                  fontSize: "1.15rem",
                  letterSpacing: "0.1em",
                  textAlign: "center",
                  wordBreak: "break-all",
                  userSelect: "all",
                }}
              >
                {enrollSecret.match(/.{1,4}/g)?.join(" ") ?? enrollSecret}
              </div>
              {secretCopied && <Alert tone="info">{secretCopied}</Alert>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(enrollSecret);
                      setSecretCopied("کلید مخفی کپی شد.");
                    } catch {
                      setSecretCopied("کپی خودکار در دسترس نیست.");
                    }
                  }}
                >
                  کپی کلید مخفی
                </Button>
                {enrollUri && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(enrollUri);
                        setSecretCopied("نشانی otpauth کپی شد.");
                      } catch {
                        setSecretCopied("کپی خودکار در دسترس نیست.");
                      }
                    }}
                  >
                    کپی نشانی otpauth://
                  </Button>
                )}
              </div>
              <Field label="کد ۶ رقمی اپلیکیشن" htmlFor="security-enroll-code" required>
                <Input
                  id="security-enroll-code"
                  inputMode="numeric"
                  dir="ltr"
                  autoComplete="one-time-code"
                  maxLength={7}
                  value={enrollCode}
                  onChange={(event) => setEnrollCode(event.target.value)}
                  placeholder="123456"
                  style={{ maxWidth: "14rem", textAlign: "center", fontSize: "1.3rem", letterSpacing: "0.3rem", fontWeight: 800 }}
                />
              </Field>
              <div className={styles.actionRow}>
                <Button type="submit" variant={buttonVariant} disabled={enrollBusy}>
                  {enrollBusy ? "در حال تأیید..." : "تأیید و صدور کدهای بازیابی"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={enrollBusy}
                  onClick={() => {
                    setEnrollSecret(null);
                    setEnrollUri(null);
                    setEnrollError(null);
                  }}
                >
                  انصراف از مرحله
                </Button>
              </div>
            </form>
          )}

          {!newRecoveryCodes && (
            <div className={styles.actionRow}>
              {!enrollSecret && (
                <Button type="button" variant={buttonVariant} disabled={enrollBusy} onClick={() => void startEnrollment()}>
                  {enrollBusy
                    ? "در حال آماده‌سازی..."
                    : mfaStatus?.enrolled
                      ? "جایگزینی کلید اپلیکیشن"
                      : "فعال‌سازی احراز هویت دومرحله‌ای"}
                </Button>
              )}
              {mfaStatus?.enrolled && !isPrivileged && !enrollSecret && (
                <Button type="button" variant="danger" onClick={() => setDisableModalOpen(true)}>
                  غیرفعال کردن دو مرحله‌ای
                </Button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Sessions */}
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>نشست‌ها و دستگاه‌های فعال</h2>
            <p className={styles.panelSubtitle}>
              فهرست نشست‌های باز حساب شما؛ می‌توانید هر نشست دیگر را از راه دور پایان دهید.
            </p>
          </div>
          <Badge tone="info">{toPersianDigits(sessions.length)} نشست فعال</Badge>
        </div>

        <div style={{ display: "grid", gap: "var(--space-3)" }}>
          {sessionsError && <Alert tone="danger">{sessionsError}</Alert>}
          {sessionsNotice && <Alert tone="success">{sessionsNotice}</Alert>}

          {sessions.length === 0 ? (
            <p style={{ color: "var(--foreground-muted)", fontSize: "var(--text-sm)" }}>نشست فعالی ثبت نشده است.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)", minWidth: "42rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-strong)", textAlign: "start" }}>
                    <th style={{ padding: "0.65rem 0.75rem" }}>دستگاه / مرورگر</th>
                    <th style={{ padding: "0.65rem 0.75rem" }}>IP (محدودشده)</th>
                    <th style={{ padding: "0.65rem 0.75rem" }}>آخرین استفاده</th>
                    <th style={{ padding: "0.65rem 0.75rem" }}>وضعیت</th>
                    <th style={{ padding: "0.65rem 0.75rem" }}>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((item) => (
                    <tr key={item.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "0.75rem" }}>
                        <strong style={{ display: "block" }}>{item.deviceName || describeUserAgent(item.userAgent)}</strong>
                        <span style={{ fontSize: "var(--text-xs)", color: "var(--foreground-muted)" }}>
                          ورود با {authMethodLabel(item.authMethod)} · {formatJalaliDateTime(item.createdAt)}
                        </span>
                      </td>
                      <td style={{ padding: "0.75rem" }} dir="ltr">{item.ipAddress || "—"}</td>
                      <td style={{ padding: "0.75rem", fontSize: "var(--text-xs)" }}>{formatJalaliDateTime(item.lastUsedAt)}</td>
                      <td style={{ padding: "0.75rem" }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                          {item.current && <Badge tone="brand">نشست فعلی</Badge>}
                          {item.mfaVerified && <Badge tone="success">MFA</Badge>}
                        </div>
                      </td>
                      <td style={{ padding: "0.75rem" }}>
                        <Button
                          type="button"
                          size="sm"
                          variant={item.current ? "ghost" : "danger"}
                          disabled={sessionBusyId !== null}
                          onClick={() => void revokeSession(item)}
                        >
                          {sessionBusyId === item.id ? "..." : item.current ? "خروج از این دستگاه" : "پایان نشست"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className={styles.actionRow}>
            <Button
              type="button"
              variant="danger"
              disabled={sessionBusyId !== null}
              onClick={() => void logoutAll()}
            >
              {sessionBusyId === "all" ? "در حال خروج..." : "خروج از همه دستگاه‌ها (شامل این دستگاه)"}
            </Button>
          </div>
        </div>
      </section>

      <Modal
        open={disableModalOpen}
        title="غیرفعال‌سازی احراز هویت دومرحله‌ای"
        onClose={() => { if (!disableBusy) setDisableModalOpen(false); }}
      >
        <div style={{ display: "grid", gap: "var(--space-4)" }}>
          <Alert tone="warning">
            با غیرفعال‌سازی، امنیت حساب شما به گذرواژه (یا رمز پیامکی) کاهش می‌یابد، همه کدهای بازیابی فعلی باطل شده و نشست‌های دیگر شما پایان می‌یابند. برای ادامه، کد تازه اپلیکیشن احراز هویت از شما خواسته می‌شود.
          </Alert>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--space-2)" }}>
            <Button type="button" variant="secondary" disabled={disableBusy} onClick={() => setDisableModalOpen(false)}>
              انصراف
            </Button>
            <Button type="button" variant="danger" disabled={disableBusy} onClick={() => void disableMfa()}>
              {disableBusy ? "در حال بررسی..." : "غیرفعال‌سازی با تأیید TOTP"}
            </Button>
          </div>
        </div>
      </Modal>

      {stepUpDialog}
    </div>
  );
}
