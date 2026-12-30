import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./layout.module.css";
import { BrandLogo } from "@/components/brand/BrandLogo";

type AuthShellProps = {
  children: ReactNode;
  eyebrow?: string;
  title: ReactNode;
  description?: string;
  imageSrc?: string;
  imageAlt?: string;
  highlights?: string[];
  compact?: boolean;
};

const DEFAULT_HIGHLIGHTS = [
  "خرید عمده با قیمت پله‌ای شفاف",
  "دسترسی جداگانه برای خریدار، تأمین‌کننده و مدیریت",
  "پشتیبانی از حساب‌های شخصی و سازمانی",
];

export function AuthShell({
  children,
  eyebrow = "قنادچی",
  title,
  description,
  imageSrc = "/images/brand/ghanadchi-ath.png",
  imageAlt = "",
  highlights = DEFAULT_HIGHLIGHTS,
  compact = false,
}: AuthShellProps) {
  return (
    <div className={styles.authShell} data-compact={compact ? "true" : "false"}>
      <aside className={styles.authAside}>
        <div className={styles.authAsideMedia} aria-hidden={imageAlt ? undefined : true}>
          <Image src={imageSrc} alt={imageAlt} fill priority sizes="(min-width: 64rem) 52vw, 0px" className={styles.authAsideImage} />
          <div className={styles.authAsideOverlay} />
        </div>

        <div className={styles.authAsideInner}>
          <div className={styles.authAsideTop}>
            <Link href="/" className={styles.authBrandLink} aria-label="بازگشت به صفحه اصلی قنادچی">
              <BrandLogo size="auth" className={styles.authBrandAside} />
            </Link>
          </div>

          <div className={styles.authAsideBody}>
            <p className={styles.authAsideEyebrow}>{eyebrow}</p>
            <h1 className={styles.authAsideTitle}>{title}</h1>
            {description ? <p className={styles.authAsideLead}>{description}</p> : null}
            {highlights.length > 0 ? (
              <ul className={styles.authAsideList}>
                {highlights.map((item) => (
                  <li key={item} className={styles.authAsideListItem}>
                    <span className={styles.authAsideBullet} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <p className={styles.authAsideFoot}>بازار تخصصی مواد اولیه قنادی و شیرینی‌پزی</p>
        </div>
      </aside>

      <main className={styles.authMain}>
        <div className={styles.authMainInner}>
          <div className={styles.authMobileBrand}>
            <Link href="/" aria-label="صفحه اصلی قنادچی">
              <BrandLogo size="header" priority />
            </Link>
          </div>
          <div className={styles.authMobileVisual} aria-hidden="true">
            <Image src={imageSrc} alt="" fill priority sizes="(max-width: 63.99rem) 100vw, 0px" className={styles.authMobileVisualImage} />
            <div className={styles.authMobileVisualOverlay} />
            <div className={styles.authMobileVisualCaption}>
              <span className={styles.authAsideEyebrow}>{eyebrow}</span>
            </div>
          </div>
          <div className={styles.authCard}>{children}</div>
          <p className={styles.authMainNote}>
            نیاز به راهنمایی دارید؟{" "}
            <Link href="/contact" className={styles.authInlineLink}>تماس با قنادچی</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
