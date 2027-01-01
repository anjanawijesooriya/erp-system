"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Button } from "./button";
import { cn } from "./cn";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  widthClassName?: string;
  /** Defaults to "dialog"; pass "alertdialog" for a destructive confirmation. */
  role?: "dialog" | "alertdialog";
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  children: React.ReactNode;
}

/**
 * Bare centered-overlay shell for a custom dialog (e.g. one with its own
 * form, like a type-to-confirm delete). Portaled to <body> so it never
 * inherits text-align/white-space/etc. from wherever in the DOM it's
 * triggered — e.g. a table cell's `text-right whitespace-nowrap` around a
 * row's "..." menu button. For a plain confirm/cancel prompt, use
 * ConfirmDialog instead.
 */
export function Modal({
  open,
  onClose,
  widthClassName = "max-w-sm",
  role = "dialog",
  ariaLabelledBy,
  ariaDescribedBy,
  children,
}: ModalProps) {
  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-4 print:hidden"
      style={{ animation: "overlay-in 0.15s ease-out" }}
      onClick={onClose}
    >
      <div
        role={role}
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        className={cn("w-full rounded-2xl bg-white p-5 text-left shadow-xl", widthClassName)}
        style={{ animation: "dialog-in 0.18s ease-out" }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function WarningIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function InfoIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

/** Centered modal confirmation used before destructive or hard-to-reverse actions. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const confirmRef = React.useRef<HTMLButtonElement>(null);
  const isDestructive = variant === "destructive";

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKey);
    // Destructive actions default focus to Cancel, not the confirm button,
    // so an accidental Enter/double-click doesn't complete the action.
    if (!isDestructive) confirmRef.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onCancel, isDestructive]);

  return (
    <Modal
      open={open}
      onClose={onCancel}
      role={isDestructive ? "alertdialog" : "dialog"}
      ariaLabelledBy="confirm-dialog-title"
      ariaDescribedBy={description ? "confirm-dialog-description" : undefined}
    >
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
            isDestructive ? "bg-danger-50 text-danger-600" : "bg-brand-50 text-brand-600",
          )}
        >
          {isDestructive ? <WarningIcon className="h-5 w-5" /> : <InfoIcon className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1 pt-1">
          <h2 id="confirm-dialog-title" className="text-base font-semibold leading-snug text-slate-900">
            {title}
          </h2>
          {description && (
            <p id="confirm-dialog-description" className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
        <Button
          ref={confirmRef}
          type="button"
          variant={isDestructive ? "destructive" : "default"}
          onClick={onConfirm}
          disabled={pending}
        >
          {pending ? "Working..." : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
