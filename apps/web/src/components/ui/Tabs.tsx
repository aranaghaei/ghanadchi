"use client";

import { useRef, type KeyboardEvent } from "react";
import styles from "./ui.module.css";

export function Tabs({
  tabs,
  active,
  onChange,
  label = "زوبانه‌ها",
}: {
  tabs: Array<{ id: string; label: string }>;
  active: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const current = tabs.findIndex((tab) => tab.id === active);
    if (current < 0) return;
    // RTL: ArrowLeft advances to the next tab, ArrowRight returns to the previous.
    let next = current;
    if (event.key === "ArrowLeft") next = (current + 1) % tabs.length;
    if (event.key === "ArrowRight") next = (current - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    event.preventDefault();
    onChange(tabs[next].id);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons?.[next]?.focus();
  }

  return (
    <div ref={listRef} className={styles.tabs} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`tab-${tab.id}`}
          aria-selected={active === tab.id}
          tabIndex={active === tab.id ? 0 : -1}
          className={[styles.tab, active === tab.id ? styles.tabActive : ""].filter(Boolean).join(" ")}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
