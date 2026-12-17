"use client";

import { useEffect, useRef } from "react";
import type { MouseEvent, ReactNode, RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])'
].join(",");
const dialogStack: symbol[] = [];

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true"
  );
}

function useDialogBehavior(onClose: () => void): RefObject<HTMLDivElement | null> {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const dialogIdRef = useRef(Symbol("dialog"));

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const dialogId = dialogIdRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogStack.push(dialogId);

    const initialTarget =
      dialog === null
        ? undefined
        : (dialog.querySelector<HTMLElement>("[data-autofocus]:not([disabled])") ??
          focusableElements(dialog)[0]);
    (initialTarget ?? dialog)?.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (dialogStack.at(-1) !== dialogId) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || dialog === null) return;

      const focusable = focusableElements(dialog);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (first === undefined || last === undefined) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      const stackIndex = dialogStack.lastIndexOf(dialogId);
      if (stackIndex !== -1) dialogStack.splice(stackIndex, 1);
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return dialogRef;
}

type DialogSurfaceProps = Readonly<{
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  children: ReactNode;
  variant?: "dialog" | "drawer";
  floating?: boolean;
  role?: "dialog" | "alertdialog";
  panelClassName?: string;
}>;

export function DialogSurface({
  labelledBy,
  describedBy,
  onClose,
  children,
  variant = "dialog",
  floating = false,
  role = "dialog",
  panelClassName = ""
}: DialogSurfaceProps): ReactNode {
  const dialogRef = useDialogBehavior(onClose);
  const drawer = variant === "drawer";
  const floatingDrawer = drawer && floating;
  const hasCustomMaxWidth = /\bmax-w-/.test(panelClassName);
  const hasCustomPadding = /(?:^|\s)(?:[a-z]+:)?p(?:[xytrbl])?-/.test(panelClassName);

  function closeFromBackdrop(event: MouseEvent<HTMLDivElement>): void {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <div
      role="presentation"
      onMouseDown={closeFromBackdrop}
      className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-md animate-fade-in motion-reduce:animate-none ${
        floatingDrawer
          ? "flex items-end justify-center p-3 sm:items-stretch sm:justify-end sm:p-4"
          : drawer
            ? "flex items-end justify-center sm:items-stretch sm:justify-end"
            : "grid items-start justify-items-center overflow-y-auto overscroll-contain p-4 sm:items-center sm:p-6"
      }`}
    >
      <div
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        {...(describedBy === undefined ? {} : { "aria-describedby": describedBy })}
        tabIndex={-1}
        className={`${
          floatingDrawer
            ? `safe-area-bottom max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto overscroll-contain rounded-[28px] border border-line-strong bg-surface-elevated/95 ${hasCustomPadding ? "" : "px-5 pt-2 sm:p-7 "}shadow-[0_28px_80px_-18px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.06] backdrop-blur-2xl outline-none animate-sheet-in motion-reduce:animate-none sm:h-full sm:max-h-none ${hasCustomMaxWidth ? "" : "sm:max-w-md "}sm:animate-drawer-in sm:motion-reduce:animate-none`
            : drawer
              ? `safe-area-bottom max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line-strong bg-surface-elevated/95 ${hasCustomPadding ? "" : "px-5 pt-2 sm:p-7 sm:pt-7 "}backdrop-blur-2xl outline-none animate-sheet-in motion-reduce:animate-none sm:h-dvh sm:max-h-none sm:max-w-md sm:rounded-none sm:border-t-0 sm:border-l sm:animate-drawer-in sm:motion-reduce:animate-none`
              : `max-h-[calc(100dvh-2rem)] w-full ${hasCustomMaxWidth ? "" : "max-w-sm "}overflow-y-auto overscroll-contain rounded-3xl border border-line-strong bg-surface-elevated/95 ${hasCustomPadding ? "" : "p-5 sm:p-7 "}shadow-2xl backdrop-blur-2xl outline-none animate-scale-up motion-reduce:animate-none`
        } ${panelClassName}`}
      >
        {drawer ? (
          <span
            className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-border sm:hidden"
            aria-hidden="true"
          />
        ) : null}
        {children}
      </div>
    </div>
  );
}
