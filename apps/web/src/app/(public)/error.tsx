"use client";

import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/Feedback";

export default function PublicError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ maxWidth: "40rem", marginInline: "auto", padding: "var(--space-10) var(--space-4)" }}>
      <ErrorState
        title="نمایش این بخش از بازار با خطا روبه‌رو شد"
        action={
          <div style={{ display: "flex", gap: "var(--space-3)" }}>
            <button type="button" className={buttonClasses("primary")} onClick={reset}>تلاش مجدد</button>
            <Link href="/" className={buttonClasses("secondary")}>صفحه اصلی</Link>
          </div>
        }
      />
    </div>
  );
}
