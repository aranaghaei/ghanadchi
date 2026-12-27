"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./ui.module.css";

export interface DropdownAction {
  label: string;
  href: string;
  danger?: boolean | undefined;
}

/** Compact RTL-aware menu for contextual actions with outside-click and Escape dismissal. */
export function DropdownMenu({
  label,
  trigger,
  items,
  className = "",
}: {
  label: string;
  trigger: ReactNode;
  items: DropdownAction[];
  className?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={[styles.dropdown, className].filter(Boolean).join(" ")}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        {trigger}
      </button>
      {open && (
        <div id={menuId} className={styles.dropdownMenu} role="menu" aria-label={label}>
          {items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              role="menuitem"
              className={[styles.dropdownItem, item.danger ? styles.dropdownItemDanger : ""].filter(Boolean).join(" ")}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
