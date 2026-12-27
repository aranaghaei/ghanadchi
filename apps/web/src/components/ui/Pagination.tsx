"use client";

import Link from "next/link";
import { toPersianDigits } from "@/lib/format/persian";
import styles from "./ui.module.css";

/** Shared RTL pagination: URL-driven (hrefForPage) or state-driven (onPageChange). */
export function Pagination({
  page,
  totalPages,
  hrefForPage,
  onPageChange,
  label = "صفحه‌بندی",
}: {
  page: number;
  totalPages: number;
  hrefForPage?: ((page: number) => string) | undefined;
  onPageChange?: ((page: number) => void) | undefined;
  label?: string | undefined;
}) {
  if (totalPages <= 1) return null;

  const window = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const visible = [...window].filter((item) => item >= 1 && item <= totalPages).sort((a, b) => a - b);
  const pages: Array<number | "ellipsis"> = [];
  visible.forEach((item, index) => {
    if (index > 0 && item - visible[index - 1] > 1) pages.push("ellipsis");
    pages.push(item);
  });

  const renderButton = (target: number, text: string, ariaLabel: string, active = false, disabled = false) => {
    const className = [styles.pageButton, active ? styles.pageButtonActive : ""].filter(Boolean).join(" ");
    if (hrefForPage) {
      return (
        <Link key={`${ariaLabel}-${target}`} className={className} href={hrefForPage(target)} aria-label={ariaLabel} aria-current={active ? "page" : undefined}>
          {text}
        </Link>
      );
    }
    return (
      <button
        key={`${ariaLabel}-${target}`}
        type="button"
        className={className}
        disabled={disabled}
        onClick={() => onPageChange?.(target)}
        aria-label={ariaLabel}
        aria-current={active ? "page" : undefined}
      >
        {text}
      </button>
    );
  };

  return (
    <nav aria-label={label} className={[styles.pagination, styles.paginationCompact].filter(Boolean).join(" ")}>
      {page > 1
        ? renderButton(page - 1, "قبل", "صفحه قبل")
        : <span className={styles.pageButton} aria-disabled="true">قبل</span>}
      {pages.map((item, index) =>
        item === "ellipsis" ? (
          <span key={`ellipsis-${index}`} className={styles.pageEllipsis} aria-hidden="true">…</span>
        ) : (
          renderButton(item, toPersianDigits(item), `صفحه ${toPersianDigits(item)}`, item === page)
        ),
      )}
      {page < totalPages
        ? renderButton(page + 1, "بعد", "صفحه بعد")
        : <span className={styles.pageButton} aria-disabled="true">بعد</span>}
    </nav>
  );
}
