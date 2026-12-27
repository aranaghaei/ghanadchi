"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { toPersianDigits } from "@/lib/format/persian";

export function RecoveryCodesPanel({
  codes,
  confirmed,
  onConfirmChange,
}: {
  codes: string[];
  confirmed?: boolean;
  onConfirmChange?: (checked: boolean) => void;
}) {
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopyNotice("کدهای بازیابی کپی شدند. آن‌ها را در فضای امن ذخیره کنید.");
    } catch {
      setCopyNotice("کپی خودکار در دسترس نبود؛ لطفاً کدها را دستی یادداشت کنید.");
    }
  };

  const downloadTxt = () => {
    const blob = new Blob(
      [
        "کدهای بازیابی قنادچی (هر کد فقط یک‌بار قابل استفاده است)\n",
        "====================================================\n\n",
        `${codes.join("\n")}\n`,
      ],
      { type: "text/plain;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "ghanadchi-recovery-codes.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5_000);
  };

  return (
    <div style={{ display: "grid", gap: "var(--space-4)", marginBlockStart: "var(--space-4)" }}>
      <Alert tone="warning" title="فقط همین یک‌بار نمایش داده می‌شوند">
        این {toPersianDigits(codes.length)} کد بازیابی برای زمانی است که به اپلیکیشن احراز هویت دسترسی ندارید. هر کد فقط یک‌بار مصرف است و پس از بستن این صفحه دیگر قابل مشاهده نیست.
      </Alert>
      <div
        dir="ltr"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(9.5rem, 1fr))",
          gap: "var(--space-2)",
          padding: "var(--space-4)",
          background: "var(--surface-muted)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          fontFamily: "monospace",
          fontSize: "1rem",
          fontWeight: 800,
          letterSpacing: "0.04em",
          textAlign: "center",
          userSelect: "all",
        }}
      >
        {codes.map((code) => (
          <span key={code} style={{ padding: "0.35rem 0.5rem", background: "var(--surface)", borderRadius: "var(--radius-sm)" }}>
            {code}
          </span>
        ))}
      </div>
      {copyNotice && <Alert tone="info">{copyNotice}</Alert>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
        <Button type="button" variant="secondary" size="sm" onClick={() => void copyAll()}>
          کپی همه کدها
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={downloadTxt}>
          دانلود فایل متنی کدها
        </Button>
      </div>
      {onConfirmChange && (
        <label style={{ display: "flex", alignItems: "flex-start", gap: "0.6rem", fontSize: "var(--text-sm)", cursor: "pointer", lineHeight: 1.7 }}>
          <input
            type="checkbox"
            checked={Boolean(confirmed)}
            onChange={(event) => onConfirmChange(event.target.checked)}
            style={{ marginBlockStart: "0.25rem", accentColor: "var(--brand)" }}
          />
          <span>کدهای بازیابی را در مکان امنی ذخیره کردم و تأیید می‌کنم که متوجه یک‌بارمصرف بودن هر کد هستم.</span>
        </label>
      )}
    </div>
  );
}
