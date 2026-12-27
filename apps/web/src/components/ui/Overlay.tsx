"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./ui.module.css";
import { Button } from "./Button";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Shared focus restoration, Escape handling and scroll lock for modal surfaces. */
function useOverlayBehavior(open: boolean, onClose: () => void, containerRef: React.RefObject<HTMLDivElement | null>) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const frame = window.requestAnimationFrame(() => {
      const first = containerRef.current?.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !containerRef.current) return;
      const focusables = [...containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !containerRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !containerRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open, containerRef]);
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useOverlayBehavior(open, onClose, dialogRef);

  if (!open) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.overlayHeader}>
          <h2 id={titleId} style={{ fontSize: "var(--text-lg)" }}>{title}</h2>
          <Button size="sm" variant="ghost" onClick={onClose} aria-label="بستن" iconOnly>
            ✕
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useOverlayBehavior(open, onClose, drawerRef);

  if (!open) return null;

  return (
    <div className={[styles.overlay, styles.drawerOverlay].join(" ")} onClick={onClose}>
      <div
        ref={drawerRef}
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.overlayHeader}>
          <strong id={titleId}>{title}</strong>
          <Button size="sm" variant="ghost" onClick={onClose} aria-label="بستن" iconOnly>
            ✕
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export interface ConfirmReasonField {
  label: string;
  placeholder?: string | undefined;
  minLength?: number | undefined;
  maxLength?: number | undefined;
}

/** Replaces native window.confirm/prompt for irreversible actions. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "تأیید",
  cancelLabel = "انصراف",
  destructive = false,
  loading = false,
  reasonField,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string | undefined;
  cancelLabel?: string | undefined;
  destructive?: boolean | undefined;
  loading?: boolean | undefined;
  reasonField?: ConfirmReasonField | undefined;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return <ConfirmDialogContent {...{ title, description, confirmLabel, cancelLabel, destructive, loading, reasonField, onConfirm, onClose }} />;
}

function ConfirmDialogContent({
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive,
  loading,
  reasonField,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive: boolean;
  loading: boolean;
  reasonField: ConfirmReasonField | undefined;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  function submit() {
    const trimmed = reason.trim();
    if (reasonField) {
      const min = reasonField.minLength ?? 1;
      const max = reasonField.maxLength ?? 500;
      if (trimmed.length < min || trimmed.length > max) {
        setReasonError(`متن باید بین ${min} تا ${max} نویسه باشد.`);
        return;
      }
    }
    onConfirm(trimmed);
  }

  return (
    <Modal open title={title} onClose={loading ? () => {} : onClose}>
      <p className={styles.confirmBody}>{description}</p>
      {reasonField && (
        <label className={styles.field} style={{ marginBlockStart: "var(--space-4)" }}>
          <span className={styles.fieldLabel}>{reasonField.label}</span>
          <textarea
            className={[styles.control, reasonError ? styles.controlError : ""].filter(Boolean).join(" ")}
            rows={3}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (reasonError) setReasonError("");
            }}
            placeholder={reasonField.placeholder}
            aria-invalid={Boolean(reasonError)}
            aria-describedby={reasonError ? "confirm-reason-error" : undefined}
            disabled={loading}
          />
          {reasonError && <span id="confirm-reason-error" className={styles.fieldError} role="alert">{reasonError}</span>}
        </label>
      )}
      <div className={styles.confirmActions}>
        <Button variant="secondary" onClick={onClose} disabled={loading}>{cancelLabel}</Button>
        <Button variant={destructive ? "danger" : "primary"} loading={loading} onClick={submit}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
