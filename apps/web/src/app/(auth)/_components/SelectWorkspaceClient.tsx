"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert } from "@/components/ui/Surface";
import { LoadingState } from "@/components/ui/Feedback";
import { buttonClasses } from "@/components/ui/Button";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { MeResponse } from "@/lib/api/contracts";
import { availableWorkspaces, roleAwareNextPath, safeNextPath } from "@/lib/auth/redirect";
import styles from "../auth.module.css";

export function SelectWorkspaceClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiRequest<MeResponse>("/auth/me")
      .then((data) => {
        if (!mounted) return;
        // if session is MFA-pending, force MFA flow (no workspace choice yet)
        if (data.mfa.pending) {
          const target = data.mfa.enrolled ? "/mfa/challenge" : "/mfa/enroll";
          const safeNext = safeNextPath(rawNext, "/buyer");
          router.replace(`${target}?next=${encodeURIComponent(safeNext)}`);
          return;
        }
        const workspaces = availableWorkspaces(data);
        const safeNext = safeNextPath(rawNext, "/buyer");
        if (workspaces.length <= 1) {
          router.replace(roleAwareNextPath(safeNext, data));
          return;
        }
        setMe(data);
      })
      .catch((cause) => {
        if (!mounted) return;
        if (cause instanceof ApiError && (cause.status === 401 || cause.code === "SESSION_EXPIRED" || cause.code === "SESSION_REVOKED")) {
          router.replace(`/login?next=${encodeURIComponent(safeNextPath(rawNext, "/buyer"))}`);
          return;
        }
        setError(cause instanceof Error ? cause.message : "امکان بررسی دسترسی‌ها وجود ندارد.");
      });
    return () => {
      mounted = false;
    };
  }, [rawNext, router]);

  if (error) {
    return (
      <div className={styles.form} style={{ marginBlockStart: 0 }}>
        <Alert tone="danger">{error}</Alert>
        <Link href="/login" className={buttonClasses("secondary", "md", true)}>بازگشت به ورود</Link>
      </div>
    );
  }

  if (!me) return <LoadingState label="در حال بررسی دسترسی‌ها..." />;

  const workspaces = availableWorkspaces(me);
  const safeNext = safeNextPath(rawNext, "/buyer");

  return (
    <div className={styles.form} style={{ marginBlockStart: "var(--space-5)" }}>
      <div style={{ display: "grid", gap: "0.75rem" }}>
        {workspaces.map((ws) => {
          const target = roleAwareNextPath(ws.href, me, ws.href);
          const isSuggested = roleAwareNextPath(safeNext, me) === target || (safeNext.startsWith(ws.href) && roleAwareNextPath(safeNext, me).startsWith(ws.href));
          return (
            <Link
              key={ws.kind}
              href={target}
              className={styles.workspaceChoice}
              data-suggested={isSuggested ? "true" : "false"}
            >
              <span className={styles.workspaceChoiceTop}>
                <strong className={styles.workspaceChoiceTitle}>{ws.label}</strong>
                {isSuggested ? <span className={styles.workspaceChoiceBadge}>پیشنهادی</span> : null}
              </span>
              <span className={styles.workspaceChoiceDesc}>{ws.description}</span>
              <span className={styles.workspaceChoiceAction}>ورود به این فضا ←</span>
            </Link>
          );
        })}
      </div>
      <div className={styles.footerLinks} style={{ marginBlockStart: "var(--space-2)" }}>
        <Link href="/buyer/profile">پروفایل حساب</Link>
        <Link href="/login">ورود با حساب دیگر</Link>
      </div>
    </div>
  );
}
