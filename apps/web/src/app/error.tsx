"use client";

import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/Feedback";
import styles from "@/components/ui/ui.module.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className={`${styles.statePage} pageEnter`}>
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
