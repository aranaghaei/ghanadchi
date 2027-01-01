import Image from "next/image";
import Link from "next/link";
import styles from "./BrandLogo.module.css";

type BrandLogoProps = {
  size?: "header" | "footer" | "auth" | "workspace";
  href?: string;
  className?: string;
  priority?: boolean;
  showTagline?: boolean;
};

/** Constrained, responsive brand mark. The intrinsic dimensions preserve the logo aspect ratio. */
export function BrandLogo({
  size = "header",
  href = "/",
  className,
  priority = false,
  showTagline = false,
}: BrandLogoProps) {
  return (
    <Link href={href} className={[styles.logoLink, styles[size], className ?? ""].filter(Boolean).join(" ")} aria-label="قنادچی - صفحه اصلی">
      <Image
        src="/images/brand/ghanadchi-logo.webp"
        alt="لوگوی قنادچی"
        width={1454}
        height={817}
        priority={priority}
        className={styles.logoImage}
        sizes="(max-width: 640px) 130px, 180px"
      />
      {showTagline && <span className={styles.tagline}>بازار حرفه‌ای قنادی</span>}
    </Link>
  );
}
