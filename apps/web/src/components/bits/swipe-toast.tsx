"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type MotionStyle,
  type PanInfo
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import {
  dismissNotification,
  useNotifications,
  type NotificationId,
  type NotificationVariant,
  type ToastItem
} from "@/lib/notifications";

const VARIANT_META: Record<
  NotificationVariant,
  Readonly<{
    accentVar: string;
    iconClass: string;
    fuseClass: string;
  }>
> = {
  success: {
    accentVar: "var(--color-income)",
    iconClass: "text-income",
    fuseClass: "bg-income"
  },
  info: {
    accentVar: "var(--color-accent)",
    iconClass: "text-accent",
    fuseClass: "bg-accent"
  },
  warning: {
    accentVar: "var(--color-warning)",
    iconClass: "text-warning",
    fuseClass: "bg-warning"
  },
  error: {
    accentVar: "var(--color-expense)",
    iconClass: "text-expense",
    fuseClass: "bg-expense"
  },
  loading: {
    accentVar: "var(--color-accent)",
    iconClass: "text-accent",
    fuseClass: "bg-accent"
  }
};

function renderVariantIcon(variant: NotificationVariant): ReactNode {
  const iconClass = `h-4 w-4 shrink-0 ${VARIANT_META[variant].iconClass}`;
  switch (variant) {
    case "success":
      return <CheckCircle2 className={iconClass} aria-hidden="true" />;
    case "info":
      return <Info className={iconClass} aria-hidden="true" />;
    case "warning":
      return <AlertTriangle className={iconClass} aria-hidden="true" />;
    case "error":
      return <AlertCircle className={iconClass} aria-hidden="true" />;
    case "loading":
      return <Loader2 className={`${iconClass} animate-spin`} aria-hidden="true" />;
  }
}

export type SwipeToastProps = Readonly<{
  item: ToastItem;
  onDismiss: (id: NotificationId, reason?: "user" | "auto") => void;
  inline?: boolean;
}>;

/**
 * React Bits-inspired SwipeToast card: rises smoothly, supports drag/swipe-down
 * dismissal, pauses on hover/focus, and renders a burning fuse countdown bar.
 */
export function SwipeToast({ item, onDismiss, inline = false }: SwipeToastProps): ReactNode {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(item.duration);
  const startedAtRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasFiniteFuse = Number.isFinite(item.duration) && item.duration > 0;

  // Reset remaining time whenever this toast is created or updated in place.
  useEffect(() => {
    remainingRef.current = item.duration;
    startedAtRef.current = null;
  }, [item.id, item.updatedAt, item.duration]);

  useEffect(() => {
    if (!hasFiniteFuse) return undefined;

    if (paused) {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (startedAtRef.current !== null) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = null;
      }
      return undefined;
    }

    const delay = Math.max(0, remainingRef.current);
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      startedAtRef.current = null;
      onDismiss(item.id, "auto");
    }, delay);

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [hasFiniteFuse, item.id, item.updatedAt, onDismiss, paused]);

  function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): void {
    if (!item.dismissible) return;
    if (info.offset.y > 40 || info.velocity.y > 260) {
      onDismiss(item.id, "user");
    }
  }

  const meta = VARIANT_META[item.variant];
  const cardStyle: MotionStyle = {
    backgroundColor: `color-mix(in srgb, ${meta.accentVar} 10%, var(--color-surface-elevated))`,
    borderColor: `color-mix(in srgb, ${meta.accentVar} 42%, var(--color-border))`
  };

  return (
    <motion.div
      layout={!reduced}
      data-swipe-toast=""
      data-variant={item.variant}
      data-paused={paused ? "true" : "false"}
      role={item.variant === "error" ? "alert" : "status"}
      aria-live={item.variant === "error" ? "assertive" : "polite"}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.96 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.96 }}
      transition={
        reduced ? { duration: 0.12 } : { type: "spring", stiffness: 420, damping: 32, mass: 0.85 }
      }
      drag={item.dismissible && !inline && !reduced ? "y" : false}
      dragConstraints={{ top: 0, bottom: 120 }}
      dragElastic={{ top: 0.08, bottom: 0.5 }}
      dragSnapToOrigin
      onDragEnd={handleDragEnd}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      style={cardStyle}
      className="pointer-events-auto relative w-full overflow-hidden rounded-2xl border px-4 py-3.5 text-foreground shadow-lg backdrop-blur-xl select-none"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5">{renderVariantIcon(item.variant)}</span>

        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium leading-snug text-foreground">{item.title}</div>
          {item.description === undefined ? null : (
            <div className="mt-1 text-xs leading-relaxed text-foreground-muted">
              {item.description}
            </div>
          )}

          {item.action !== undefined || item.cancel !== undefined ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {item.action === undefined ? null : (
                <button
                  type="button"
                  onClick={() => {
                    item.action?.onClick();
                    onDismiss(item.id, "user");
                  }}
                  className="rounded-lg bg-accent px-3 py-1.5 font-mono text-2xs font-bold uppercase tracking-wider text-accent-foreground transition-colors hover:bg-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {item.action.label}
                </button>
              )}
              {item.cancel === undefined ? null : (
                <button
                  type="button"
                  onClick={() => {
                    item.cancel?.onClick();
                    onDismiss(item.id, "user");
                  }}
                  className="rounded-lg bg-surface-muted px-3 py-1.5 text-2xs font-semibold text-foreground-muted transition-colors hover:bg-surface-muted/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {item.cancel.label}
                </button>
              )}
            </div>
          ) : null}
        </div>

        {item.dismissible ? (
          <button
            type="button"
            onClick={() => onDismiss(item.id, "user")}
            aria-label="Dismiss notification"
            className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Burning fuse progress bar */}
      {hasFiniteFuse ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-border/40"
        >
          <div
            key={`${String(item.id)}-${item.updatedAt}`}
            data-swipe-fuse=""
            className={`h-full w-full origin-left ${meta.fuseClass}`}
            style={{
              animationName: reduced ? "none" : "swipe-toast-fuse",
              animationDuration: `${item.duration}ms`,
              animationTimingFunction: "linear",
              animationFillMode: "forwards",
              animationPlayState: paused ? "paused" : "running"
            }}
          />
        </div>
      ) : null}
    </motion.div>
  );
}

export type SwipeToasterProps = Readonly<{
  theme?: "light" | "dark" | "system";
  visibleToasts?: number;
}>;

function resolveTheme(theme: "light" | "dark" | "system"): "light" | "dark" {
  if (theme === "light" || theme === "dark") return theme;
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
  }
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

/**
 * Viewport-fixed React Bits SwipeToast stack replacing Sonner.
 */
export function SwipeToaster({
  theme = "system",
  visibleToasts = 4
}: SwipeToasterProps): ReactNode {
  const { activeToasts } = useNotifications();
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() => resolveTheme(theme));

  useEffect(() => {
    setResolvedTheme(resolveTheme(theme));
    if (theme !== "system" || typeof window === "undefined") return undefined;

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const update = (): void => setResolvedTheme(resolveTheme("system"));

    media?.addEventListener("change", update);
    const observer = typeof MutationObserver === "function" ? new MutationObserver(update) : null;
    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    return () => {
      media?.removeEventListener("change", update);
      observer?.disconnect();
    };
  }, [theme]);

  const displayed = activeToasts.slice(-visibleToasts);

  function handleRegionKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key !== "Escape") return;
    const latestDismissible = [...displayed].reverse().find((item) => item.dismissible);
    if (latestDismissible !== undefined) {
      event.stopPropagation();
      dismissNotification(latestDismissible.id, "user");
    }
  }

  return (
    <section
      aria-label="Application notifications"
      data-swipe-toaster=""
      data-theme={resolvedTheme}
      onKeyDown={handleRegionKeyDown}
      className="pointer-events-none fixed right-3 bottom-[calc(env(safe-area-inset-bottom,0px)+88px)] left-3 z-[70] flex flex-col gap-2.5 md:right-4 md:bottom-4 md:left-auto md:w-[min(372px,calc(100vw-32px))]"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {displayed.map((item) => (
          <SwipeToast key={String(item.id)} item={item} onDismiss={dismissNotification} />
        ))}
      </AnimatePresence>
    </section>
  );
}
