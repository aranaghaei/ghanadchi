"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./MessageRotator.module.css";

type MessageRotatorProps = {
  items: ReactNode[];
  /** Time between swaps, in milliseconds. */
  intervalMs?: number;
  className?: string;
};

/**
 * Shows one item at a time in a single slot.
 * A single timer swaps the item. The new item mounts with a CSS fade/slide-in
 * animation. The swap does not depend on the animation: if the animation is
 * unsupported, blocked, or turned off, the new item is still visible.
 */
export function MessageRotator({ items, intervalMs = 5000, className }: MessageRotatorProps) {
  const count = items.length;
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);

  useEffect(() => {
    if (count <= 1) return;

    let timer: number | undefined;

    const clear = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };

    const schedule = () => {
      clear();
      if (document.hidden) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        let next = indexRef.current;
        while (next === indexRef.current) {
          next = Math.floor(Math.random() * count);
        }
        indexRef.current = next;
        setIndex(next);
        schedule();
      }, intervalMs);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clear();
      } else {
        schedule();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    schedule();

    return () => {
      clear();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [count, intervalMs]);

  if (count === 0) return null;

  return (
    <div className={`${styles.rotator} ${className ?? ""}`.trim()}>
      <div key={index} className={styles.item}>
        {items[index] ?? items[0]}
      </div>
    </div>
  );
}
