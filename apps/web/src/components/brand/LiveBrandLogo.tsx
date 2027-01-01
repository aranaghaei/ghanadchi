"use client";

import { useEffect, useState } from "react";
import { BrandLogo } from "./BrandLogo";
import styles from "./LiveBrandLogo.module.css";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const STEAM_DURATION_MS = 3100;
const MIN_DELAY_MS = 2000;
const MAX_DELAY_MS = 6000;

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/** Header brand mark with a static logo and a randomly timed warm steam effect. */
export function LiveBrandLogo() {
  const [steamOn, setSteamOn] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY);

    let idleTimer: number | undefined;
    let steamTimer: number | undefined;

    const clearTimers = () => {
      if (idleTimer !== undefined) {
        window.clearTimeout(idleTimer);
        idleTimer = undefined;
      }
      if (steamTimer !== undefined) {
        window.clearTimeout(steamTimer);
        steamTimer = undefined;
      }
    };

    const schedule = () => {
      clearTimers();
      if (reduced.matches || document.hidden) return;

      idleTimer = window.setTimeout(() => {
        idleTimer = undefined;
        setSteamOn(true);
        steamTimer = window.setTimeout(() => {
          steamTimer = undefined;
          setSteamOn(false);
          schedule();
        }, STEAM_DURATION_MS);
      }, randomBetween(MIN_DELAY_MS, MAX_DELAY_MS));
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearTimers();
        setSteamOn(false);
      } else if (!reduced.matches) {
        schedule();
      }
    };

    const onMotionPreferenceChange = () => {
      if (reduced.matches) {
        clearTimers();
        setSteamOn(false);
      } else if (!document.hidden) {
        schedule();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    reduced.addEventListener("change", onMotionPreferenceChange);

    // Never start during hydration or on the first paint.
    const bootTimer = window.setTimeout(() => {
      schedule();
    }, 600);

    return () => {
      window.clearTimeout(bootTimer);
      clearTimers();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reduced.removeEventListener("change", onMotionPreferenceChange);
    };
  }, []);

  return (
    <span className={styles.stage} data-effect={steamOn ? "steam" : undefined}>
      <BrandLogo size="header" priority />
      <span className={`${styles.layer} ${styles.steam}`} aria-hidden="true">
        <span className={styles.steamWisp} />
        <span className={styles.steamWisp} />
      </span>
    </span>
  );
}
