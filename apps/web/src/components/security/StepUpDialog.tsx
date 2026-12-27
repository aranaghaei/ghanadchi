"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/Overlay";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { Alert } from "@/components/ui/Surface";
import { ApiError, apiRequest } from "@/lib/api/client";
import { toAsciiDigits } from "@/lib/validation/iranian";

/**
 * Pure retry helper: runs operation, and on STEP_UP_REQUIRED obtains a TOTP code
 * from promptForTotp, exchanges it once for step-up freshness, and retries once.
 */
export async function withStepUpRetry<T>(
  operation: () => Promise<T>,
  promptForTotp: () => Promise<string | null>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== "STEP_UP_REQUIRED") throw error;
  }

  const code = await promptForTotp();
  if (!code) {
    throw new ApiError("تأیید اضافی برای انجام این عملیات لازم است.", 403, "STEP_UP_CANCELLED");
  }
  await apiRequest("/auth/mfa/step-up", {
    method: "POST",
    body: JSON.stringify({ code: toAsciiDigits(code).replace(/\s/g, "") }),
  });
  return operation();
}

/**
 * React hook for sensitive actions. Prompts for TOTP in a Persian dialog, posts
 * POST /auth/mfa/step-up exactly once (TOTP codes are single-use per time-step),
 * and retries the original operation once.
 */
export function useStepUp(): {
  withStepUp: <T>(operation: () => Promise<T>) => Promise<T>;
  stepUpDialog: ReactNode;
} {
  const resolverRef = useRef<((granted: boolean) => void) | null>(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openPrompt = useCallback((): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current?.(false);
      resolverRef.current = resolve;
      setCode("");
      setError(null);
      setBusy(false);
      setOpen(true);
    });
  }, []);

  const withStepUp = useCallback(
    async <T,>(operation: () => Promise<T>): Promise<T> => {
      try {
        return await operation();
      } catch (cause) {
        if (!(cause instanceof ApiError) || cause.code !== "STEP_UP_REQUIRED") throw cause;
      }

      const granted = await openPrompt();
      if (!granted) {
        throw new ApiError("تأیید اضافی برای انجام این عملیات لازم است.", 403, "STEP_UP_CANCELLED");
      }
      return operation();
    },
    [openPrompt],
  );

  const closeDialog = useCallback(() => {
    setOpen(false);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(false);
  }, []);

  const submitCode = async () => {
    const clean = toAsciiDigits(code).replace(/\s/g, "");
    if (!/^\d{6}$/.test(clean)) {
      setError("کد اپلیکیشن احراز هویت باید ۶ رقم باشد.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/auth/mfa/step-up", {
        method: "POST",
        body: JSON.stringify({ code: clean }),
      });
      const resolve = resolverRef.current;
      resolverRef.current = null;
      setOpen(false);
      setBusy(false);
      resolve?.(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "کد تأیید اشتباه است.");
      setBusy(false);
    }
  };

  const stepUpDialog = (
    <Modal open={open} title="تأیید دو مرحله‌ای برای عملیات حساس" onClose={closeDialog}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void submitCode();
        }}
        style={{ display: "grid", gap: "var(--space-4)" }}
      >
        {error && <Alert tone="danger">{error}</Alert>}
        <p style={{ fontSize: "var(--text-sm)", color: "var(--foreground-muted)", lineHeight: 1.8 }}>
          برای انجام این تغییر حساس، کد ۶ رقمی فعلی اپلیکیشن احراز هویت خود را وارد کنید. این تأیید برای مدت کوتاهی معتبر است؛ کدهای بازیابی برای این مرحله پذیرفته نمی‌شوند. اگر همین کد را همین الان برای ورود استفاده کرده‌اید، تا نمایش کد بعدی در اپلیکیشن صبر کنید (جلوگیری از استفاده مجدد).
        </p>
        <Field label="کد اپلیکیشن احراز هویت (TOTP)" htmlFor="step-up-code" required>
          <Input
            id="step-up-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={7}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="123456"
            autoFocus
          />
        </Field>
        <div style={{ display: "flex", gap: "var(--space-2)", justifyContent: "flex-end" }}>
          <Button type="button" variant="secondary" onClick={closeDialog} disabled={busy}>
            انصراف
          </Button>
          <Button type="submit" variant="admin" disabled={busy}>
            {busy ? "در حال تأیید..." : "تأیید و ادامه عملیات"}
          </Button>
        </div>
      </form>
    </Modal>
  );

  return { withStepUp, stepUpDialog };
}
