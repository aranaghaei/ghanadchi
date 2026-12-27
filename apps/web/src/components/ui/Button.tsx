import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./ui.module.css";

type Variant = "primary" | "accent" | "seller" | "admin" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  /** Shows a non-layout-shifting spinner and sets aria-busy. */
  loading?: boolean;
  /** Square button for a single icon or glyph; requires aria-label. */
  iconOnly?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  iconOnly = false,
  className = "",
  type = "button",
  disabled,
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    iconOnly ? styles.iconButton : styles.button,
    iconOnly ? "" : styles[variant],
    !iconOnly && size === "sm" ? styles.sm : "",
    !iconOnly && size === "lg" ? styles.lg : "",
    fullWidth ? styles.full : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </button>
  );
}

export interface LinkButtonProps {
  href: string;
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

/** For navigation actions, prefer next/link with these shared classes. */
export function buttonClasses(variant: Variant = "primary", size: Size = "md", fullWidth = false): string {
  return [
    styles.button,
    styles[variant],
    size === "sm" ? styles.sm : size === "lg" ? styles.lg : "",
    fullWidth ? styles.full : "",
  ]
    .filter(Boolean)
    .join(" ");
}
