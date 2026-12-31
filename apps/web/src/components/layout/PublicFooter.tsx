import Link from "next/link";
import { PUBLIC_FOOTER_NAV } from "@/lib/nav/routes";
import { BrandLogo } from "@/components/brand/BrandLogo";
import styles from "./layout.module.css";

export function PublicFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div>
          <BrandLogo size="footer" className={styles.footerLogo} />
          <p className={styles.footerText}>
            بازار تخصصی عمده‌فروشی مواد اولیه، ابزار و ملزومات قنادی، شیرینی‌پزی و نانوایی در ایران؛
            ارتباط مستقیم کسب‌وکارهای حرفه‌ای با تأمین‌کنندگان معتبر.
          </p>
        </div>
        {PUBLIC_FOOTER_NAV.map((group) => (
          <div key={group.title}>
            <h2 className={styles.footerColTitle}>{group.title}</h2>
            <div className={styles.footerLinks}>
              {group.items.map((item) => (
                <Link key={item.href} href={item.href}>{item.label}</Link>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={styles.footerBottom}>
        <span className={styles.footerCopyright}>© ۱۴۰۵ قنادچی. تمامی حقوق محفوظ است.</span>
        <span className={styles.footerSignature}>بازار تخصصی مواد اولیه و ملزومات قنادی</span>
      </div>
    </footer>
  );
}
