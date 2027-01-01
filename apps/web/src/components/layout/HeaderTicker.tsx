"use client";

import { HEADER_MESSAGES } from "./headerMessages";
import { MessageRotator } from "@/components/ui/MessageRotator";
import styles from "./layout.module.css";

/** Brand announcement bar. Messages change automatically with no controls. */
export function HeaderTicker() {
  const items = HEADER_MESSAGES.map((message, index) => (
    <span key={index} className={styles.tickerLine}>
      <span className={styles.tickerFull}>{message.text}</span>
      <span className={styles.tickerShort}>{message.short}</span>
    </span>
  ));

  return (
    <div className={styles.topbar}>
      <MessageRotator items={items} intervalMs={5000} />
    </div>
  );
}
