import type { ReactNode } from "react";
import Image from "next/image";
import styles from "./product-specimen.module.css";

type Motif = "cocoa" | "wheat" | "dairy" | "tools" | "botanical" | "packaging";

const MOTIF_PATHS: Record<Motif, ReactNode> = {
  cocoa: (
    <>
      <rect x="18" y="20" width="60" height="44" rx="3" />
      <path d="M38 20v44M58 20v44M18 40h60" />
      <path d="M64 72c8 2 13 5 15 9-6 1-12-1-17-5-4 4-10 6-16 5 2-4 7-7 13-9" />
    </>
  ),
  wheat: (
    <>
      <path d="M48 82V22" />
      <path d="M48 30c-8-1-12-6-12-12 7 0 12 4 12 12Zm0 0c8-1 12-6 12-12-7 0-12 4-12 12Z" />
      <path d="M48 46c-9-1-13-6-13-12 8 0 13 4 13 12Zm0 0c9-1 13-6 13-12-8 0-13 4-13 12Z" />
      <path d="M48 62c-9-1-13-6-13-12 8 0 13 4 13 12Zm0 0c9-1 13-6 13-12-8 0-13 4-13 12Z" />
      <path d="M34 76h28" />
    </>
  ),
  dairy: (
    <>
      <path d="M20 52h56c0 14-12 24-28 24S20 66 20 52Z" />
      <path d="M28 52c4-6 12-9 20-9s16 3 20 9" />
      <path d="M40 43c-2-8 4-14 10-18 6 4 12 10 10 18" />
      <path d="M48 25c-1-5 2-8 6-10" />
      <path d="M30 82h36" />
    </>
  ),
  tools: (
    <>
      <rect x="16" y="18" width="64" height="60" rx="4" />
      <rect x="24" y="26" width="14" height="14" rx="2" />
      <rect x="41" y="26" width="14" height="14" rx="2" />
      <rect x="58" y="26" width="14" height="14" rx="2" />
      <rect x="24" y="43" width="14" height="14" rx="2" />
      <rect x="41" y="43" width="14" height="14" rx="2" />
      <rect x="58" y="43" width="14" height="14" rx="2" />
      <rect x="24" y="60" width="14" height="10" rx="2" />
      <rect x="41" y="60" width="14" height="10" rx="2" />
      <rect x="58" y="60" width="14" height="10" rx="2" />
    </>
  ),
  botanical: (
    <>
      <path d="M40 36h16v8c0 4 5 6 5 12v22c0 4-3 6-7 6H42c-4 0-7-2-7-6V56c0-6 5-8 5-12v-8Z" />
      <path d="M44 36V24h8v12M42 24h12" />
      <path d="M48 66c-9-1-14-6-14-14 9 0 14 5 14 14Zm0 0c9-1 14-6 14-14-9 0-14 5-14 14Z" />
    </>
  ),
  packaging: (
    <>
      <path d="M20 42 48 28l28 14-28 14-28-14Z" />
      <path d="M20 42v26l28 14 28-14V42" />
      <path d="M48 56v26" />
      <path d="M34 35 62 49" />
    </>
  ),
};

const TONE_CLASS: Record<Motif, string> = {
  cocoa: styles.toneCocoa,
  wheat: styles.toneWheat,
  dairy: styles.toneDairy,
  tools: styles.toneTools,
  botanical: styles.toneBotanical,
  packaging: styles.tonePackaging,
};

function resolveMotif(slug: string, categorySlug?: string | undefined): Motif {
  const text = `${slug} ${categorySlug ?? ""}`;
  if (/chocolate|cocoa|couverture/.test(text)) return "cocoa";
  if (/flour|grain|starch|yeast|bread|improver/.test(text)) return "wheat";
  if (/cream|dairy|milk/.test(text)) return "dairy";
  if (/mold|tool|equipment/.test(text)) return "tools";
  if (/color|flavor|vanilla|pistachio|nut|additive/.test(text)) return "botanical";
  if (/box|cup|packag|container/.test(text)) return "packaging";
  return "wheat";
}

/**
 * Consistent visual treatment for demo catalog items. Renders an optimized
 * next/image automatically when a real product photograph is supplied.
 */
export function ProductSpecimen({
  slug,
  title,
  caption,
  code,
  categorySlug,
  imageSrc,
  sizes = "(max-width: 48rem) 100vw, 25vw",
  compact = false,
}: {
  slug: string;
  title: string;
  caption?: string | undefined;
  code?: string | undefined;
  categorySlug?: string | undefined;
  imageSrc?: string | undefined;
  sizes?: string | undefined;
  compact?: boolean | undefined;
}) {
  const motif = resolveMotif(slug, categorySlug);
  return (
    <div className={[styles.plate, TONE_CLASS[motif], compact ? styles.compact : ""].filter(Boolean).join(" ")}>
      {imageSrc ? (
        <>
          <Image src={imageSrc} alt={title} fill sizes={sizes} className={styles.photo} />
          <span className={styles.photoShade} aria-hidden="true" />
          <span className={styles.photoCaption}>{caption ?? title}</span>
        </>
      ) : (
        <>
          {!compact && code && <span className={styles.code} dir="ltr">{code}</span>}
          <svg className={styles.motif} viewBox="0 0 96 96" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {MOTIF_PATHS[motif]}
          </svg>
          {!compact && (
            <span className={styles.caption}>
              <span>{caption ?? "نمای نمایشی کالا"}</span>
              <span className={styles.note}>تصویر نمونه</span>
            </span>
          )}
        </>
      )}
    </div>
  );
}
