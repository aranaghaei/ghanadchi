import {
  cloneElement,
  isValidElement,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import styles from "./ui.module.css";

export function Field({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  className = "",
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string | undefined;
  children: ReactNode;
}) {
  const describedById = useId();
  const description = error ?? hint;
  const enhancedChild =
    description && isValidElement<Record<string, unknown>>(children)
      ? cloneElement(children, {
          "aria-describedby": [String(children.props["aria-describedby"] ?? ""), describedById]
            .filter(Boolean)
            .join(" "),
          ...(error ? { "aria-invalid": true } : {}),
        })
      : children;

  return (
    <div className={[styles.field, className].filter(Boolean).join(" ")}>
      <label className={styles.fieldLabel} htmlFor={htmlFor}>
        {label}
        {required && <span className={styles.required} aria-hidden="true">*</span>}
      </label>
      {enhancedChild}
      {description ? (
        <span id={describedById} className={error ? styles.fieldError : styles.fieldHint} role={error ? "alert" : undefined}>
          {description}
        </span>
      ) : null}
    </div>
  );
}

export function Input({
  invalid = false,
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={[styles.control, invalid ? styles.controlError : "", className].filter(Boolean).join(" ")}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export function Select({
  invalid = false,
  className = "",
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      className={[styles.control, invalid ? styles.controlError : "", className].filter(Boolean).join(" ")}
      aria-invalid={invalid || undefined}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Textarea({
  invalid = false,
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      className={[styles.control, invalid ? styles.controlError : "", className].filter(Boolean).join(" ")}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

/** Search input with RTL-aware icon placement, accessible clear action and optional submit button. */
export function SearchField({
  label,
  id,
  value,
  onChange,
  onClear,
  placeholder = "جست‌وجو...",
  action,
  className = "",
}: {
  label: string;
  id?: string | undefined;
  value?: string | undefined;
  onChange?: (value: string) => void | undefined;
  onClear?: (() => void) | undefined;
  placeholder?: string | undefined;
  action?: ReactNode | undefined;
  className?: string | undefined;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className={[styles.searchField, className].filter(Boolean).join(" ")}>
      <label className="sr-only" htmlFor={inputId}>{label}</label>
      <span aria-hidden="true" style={{ paddingInlineStart: "0.75rem", color: "var(--foreground-subtle)" }}>
        ⌕
      </span>
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
      />
      {value && onClear && (
        <button type="button" className={styles.searchClear} onClick={onClear} aria-label="پاک‌کردن جست‌وجو">
          ✕
        </button>
      )}
      {action}
    </div>
  );
}
