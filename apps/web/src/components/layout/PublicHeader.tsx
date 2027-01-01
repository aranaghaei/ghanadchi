"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Drawer } from "@/components/ui/Overlay";
import { PUBLIC_MAIN_NAV, PUBLIC_SECONDARY_NAV } from "@/lib/nav/routes";
import { useDemoStore } from "@/lib/state/demo-store";
import { apiRequest } from "@/lib/api/client";
import styles from "./layout.module.css";

export function PublicHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { compare } = useDemoStore();
  const [cartCount, setCartCount] = useState<number>(0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const cart = await apiRequest<{ items: Array<{ quantity: string }> }>("/buyer/cart");
        if (!mounted) return;
        setCartCount(cart.items.reduce((sum, i) => sum + Number(i.quantity || 0), 0));
      } catch {
        if (!mounted) return;
        setCartCount(0);
      }
    };
    void load();
    const onChange = () => void load();
    window.addEventListener("cart:changed", onChange);
    return () => { mounted = false; window.removeEventListener("cart:changed", onChange); };
  }, [pathname]);

  return (
    <>
      <div className={styles.topbar}>بازار تأمین حرفه‌ای مواد قنادی و نانوایی — خرید عمده با تأمین‌کننده معتبر</div>
      <header className={[styles.header, scrolled ? styles.headerScrolled : ""].filter(Boolean).join(" ")} data-scrolled={scrolled ? "true" : undefined}>
        <div className={styles.headerInner}>
          <div className={styles.headerBrandEntrance}>
            <BrandLogo size="header" priority />
          </div>

          <form action="/search" className={[styles.headerSearch, styles.headerSearchEntrance].join(" ")} role="search">
            <label htmlFor="header-search" className="sr-only">جستجوی کالا، برند یا تأمین‌کننده</label>
            <div className={styles.headerSearchBox}>
              <input id="header-search" name="q" type="search" placeholder="جستجوی مواد اولیه، برند یا تأمین‌کننده…" />
              <button type="submit" className={styles.headerSearchButton}>جستجو</button>
            </div>
          </form>

          <div className={[styles.headerActions, styles.headerActionsEntrance].join(" ")}>
            <Link href="/cart" className={styles.headerIconLink}>
              سبد
              {cartCount > 0 && <span className={styles.countPill}>{cartCount}</span>}
            </Link>
            <Link href="/compare" className={styles.headerIconLink}>
              مقایسه
              {compare.length > 0 && <span className={styles.countPill}>{compare.length}</span>}
            </Link>
            <div className={styles.headerCta}>
              <Link href="/login" className={[buttonClasses("ghost", "sm"), styles.headerCtaLogin].join(" ")}>ورود</Link>
              <Link href="/seller/register" className={[buttonClasses("primary", "sm"), styles.headerCtaSeller].join(" ")}>فروش در قنادچی</Link>
            </div>
            <button type="button" className={styles.mobileMenuButton} onClick={() => setMenuOpen(true)} aria-label="باز کردن فهرست منو" aria-expanded={menuOpen}>☰</button>
          </div>
        </div>

        <nav className={styles.navBar} aria-label="منوی اصلی بازار">
          <div className={styles.navInner}>
            {PUBLIC_MAIN_NAV.map((item, index) => (
              <Link key={item.href} href={item.href} className={[styles.navLink, styles.navLinkEntrance, pathname === item.href ? styles.navLinkActive : ""].filter(Boolean).join(" ")} style={{ "--nav-index": index } as CSSProperties} aria-current={pathname === item.href ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
            <Link href="/help" className={[styles.navLink, styles.navLinkEntrance, styles.navAccent].join(" ")} style={{ "--nav-index": PUBLIC_MAIN_NAV.length } as CSSProperties}>مرکز راهنمایی</Link>
          </div>
        </nav>
      </header>

      <Drawer open={menuOpen} title="منوی قنادچی" onClose={() => setMenuOpen(false)}>
        <nav className={styles.mobileNavList} aria-label="منوی موبایل">
          {[...PUBLIC_MAIN_NAV, ...PUBLIC_SECONDARY_NAV].map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</Link>
          ))}
          <Link href="/buyer" onClick={() => setMenuOpen(false)}>پنل خریدار</Link>
          <Link href="/seller" onClick={() => setMenuOpen(false)}>پنل تأمین‌کننده</Link>
          <Link href="/admin" onClick={() => setMenuOpen(false)}>پنل مدیریت</Link>
          <Link href="/login" onClick={() => setMenuOpen(false)}>ورود به حساب</Link>
          <Link href="/seller/register" onClick={() => setMenuOpen(false)}>فروش در قنادچی</Link>
        </nav>
      </Drawer>
    </>
  );
}
