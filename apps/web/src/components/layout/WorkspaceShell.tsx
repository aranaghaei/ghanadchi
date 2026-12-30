"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Drawer } from "@/components/ui/Overlay";
import { Button } from "@/components/ui/Button";
import { ADMIN_NAV, BUYER_NAV, SELLER_NAV, type WorkspaceNavSection } from "@/lib/nav/routes";
import { apiRequest, clearCsrfMemory } from "@/lib/api/client";
import type { AuthUser, MembershipItem } from "@/lib/api/contracts";
import { canAccessAdmin, canAccessSeller } from "@/lib/auth/redirect";
import { roleLabel } from "@/lib/auth/permissions";
import { WorkspaceRoleContext, type WorkspaceRole } from "@/components/workspace/WorkspaceRoleContext";
import styles from "./layout.module.css";
import { BrandLogo } from "@/components/brand/BrandLogo";

const ROLE_CONFIG: Record<
  WorkspaceRole,
  { mark: string; title: string; badge: string; accent: string; soft: string; nav: WorkspaceNavSection[] }
> = {
  buyer: {
    mark: "خ",
    title: "فضای خریدار",
    badge: "حساب خریدار",
    accent: "var(--buyer-accent)",
    soft: "var(--brand-soft)",
    nav: BUYER_NAV,
  },
  seller: {
    mark: "ت",
    title: "فضای تأمین‌کننده",
    badge: "حساب تأمین‌کننده",
    accent: "var(--seller-accent)",
    soft: "var(--seller-soft)",
    nav: SELLER_NAV,
  },
  admin: {
    mark: "م",
    title: "مدیریت پلتفرم",
    badge: "حساب مدیر",
    accent: "var(--admin-accent)",
    soft: "var(--admin-soft)",
    nav: ADMIN_NAV,
  },
};

const SECURITY_LINK: Record<WorkspaceRole, string> = {
  buyer: "/buyer/security",
  seller: "/seller/settings/account",
  admin: "/admin/security",
};

function userDisplayName(user?: AuthUser | null): string {
  if (!user) return "کاربر قنادچی";
  const name =
    user.displayName ||
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.phone ||
    user.email;
  return name || "کاربر قنادچی";
}

export function WorkspaceShell({
  role,
  user,
  permissions,
  memberships,
  children,
}: {
  role: WorkspaceRole;
  user?: AuthUser | null;
  permissions?: string[];
  memberships?: MembershipItem[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const config = ROLE_CONFIG[role];
  const basePath = `/${role}`;
  const style = {
    "--workspace-accent": config.accent,
    "--workspace-soft": config.soft,
  } as CSSProperties;

  const visibleNav = permissions
    ? config.nav
        .map((section) => ({
          ...section,
          items: section.items.filter((item) => !item.permission || permissions.includes(item.permission)),
        }))
        .filter((section) => section.items.length > 0)
    : config.nav;

  const isActive = (href: string) =>
    pathname === href || (href !== basePath && pathname.startsWith(`${href}/`));

  const workspaceContext = { permissions: permissions ?? [], memberships: memberships ?? [] };
  const canBuyer = true;
  const canSeller = canAccessSeller(workspaceContext);
  const canAdmin = canAccessAdmin(workspaceContext);
  const showSwitcher = [canBuyer, canSeller, canAdmin].filter(Boolean).length > 1;

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // Best-effort server revocation; still clear local navigation state.
    } finally {
      clearCsrfMemory();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- auth navigation requires a full reload.
      window.location.assign("/login");
    }
  };

  const sidebarContent = (
    <>
      <div className={styles.sidebarBrand}>
        <BrandLogo size="workspace" href={basePath} />
        <span className={styles.sidebarBrandTag}>{config.title}</span>
      </div>

      {visibleNav.map((section) => (
        <div key={section.title}>
          <p className={styles.sidebarGroupTitle}>{section.title}</p>
          <nav className={styles.sidebarLinks} aria-label={section.title}>
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={[styles.sidebarLink, isActive(item.href) ? styles.sidebarLinkActive : ""]
                  .filter(Boolean)
                  .join(" ")}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                <span className={styles.sidebarIcon} aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      ))}
    </>
  );

  return (
    <WorkspaceRoleContext.Provider value={role}>
    <div className={styles.workspace} style={style} data-workspace-role={role}>
      <aside className={styles.workspaceSidebar} data-dark-surface="true">{sidebarContent}</aside>
      <div>
        <header className={styles.workspaceTopbar}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button
              type="button"
              className={styles.mobileMenuButton}
              onClick={() => setMenuOpen(true)}
              aria-label="باز کردن منوی فضای کاری"
              aria-expanded={menuOpen}
            >
              ☰
            </button>
            <span className={styles.workspaceBadge}>
              {user ? roleLabel(user.platformRole) : config.badge}
            </span>
          </div>
          <div className={styles.workspaceTopbarLinks}>
            <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, color: "var(--foreground)" }}>
              {userDisplayName(user)}
            </span>
            {showSwitcher ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "var(--text-xs)" }}>
                <span style={{ color: "var(--foreground-muted)" }}>فضا:</span>
                {canBuyer && role !== "buyer" ? <Link href="/buyer" style={{ color: "var(--copper-dark)", fontWeight: 700 }}>خریدار</Link> : null}
                {canSeller && role !== "seller" ? <Link href="/seller" style={{ color: "var(--copper-dark)", fontWeight: 700 }}>تأمین‌کننده</Link> : null}
                {canAdmin && role !== "admin" ? <Link href="/admin" style={{ color: "var(--copper-dark)", fontWeight: 700 }}>مدیریت</Link> : null}
              </span>
            ) : null}
            <Link href="/" style={{ color: "var(--foreground-muted)", fontWeight: 700, fontSize: "var(--text-xs)" }}>
              بازار عمده
            </Link>
            <Link
              href={SECURITY_LINK[role]}
              style={{ color: "var(--foreground-muted)", fontWeight: 700, fontSize: "var(--text-xs)" }}
            >
              امنیت حساب
            </Link>
            <Button size="sm" variant="ghost" onClick={() => void logout()} disabled={loggingOut}>
              {loggingOut ? "در حال خروج..." : "خروج از حساب"}
            </Button>
          </div>
        </header>
        <main className={styles.workspaceBody}>{children}</main>
      </div>

      <Drawer open={menuOpen} title={config.title} onClose={() => setMenuOpen(false)}>
        {sidebarContent}
        <div className={styles.workspaceDrawerLinks}>
          {showSwitcher ? (
            <>
              {canBuyer && role !== "buyer" ? <Link href="/buyer" onClick={() => setMenuOpen(false)}>فضای خریدار</Link> : null}
              {canSeller && role !== "seller" ? <Link href="/seller" onClick={() => setMenuOpen(false)}>فضای تأمین‌کننده</Link> : null}
              {canAdmin && role !== "admin" ? <Link href="/admin" onClick={() => setMenuOpen(false)}>پنل مدیریت</Link> : null}
            </>
          ) : null}
          <Link href="/" onClick={() => setMenuOpen(false)}>بازار عمده</Link>
          <Link href={SECURITY_LINK[role]} onClick={() => setMenuOpen(false)}>امنیت حساب</Link>
          <button
            type="button"
            onClick={() => void logout()}
            disabled={loggingOut}
            style={{ textAlign: "start", color: "var(--danger)", fontWeight: 700, cursor: "pointer" }}
          >
            {loggingOut ? "در حال خروج..." : "خروج از حساب"}
          </button>
        </div>
      </Drawer>
    </div>
    </WorkspaceRoleContext.Provider>
  );
}
