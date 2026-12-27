"use client";

import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/Feedback";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main style={{ maxWidth: "40rem", marginInline: "auto", padding: "var(--space-12) var(--space-4)" }}>
      <ErrorState
        title="مشکلی در نمایش این صفحه پیش آمد"
        description="لطفاً دوباره تلاش کنید یا به صفحه اصلی بازگردید."
        action={
          <div style={{ display: "flex", gap: "var(--space-3)" }}>
            <button type="button" className={buttonClasses("primary")} onClick={reset}>تلاش مجدد</button>
            <Link href="/" className={buttonClasses("secondary")}>صفحه اصلی</Link>
          </div>
        }
      />
    </main>
  );
}
