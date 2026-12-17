"use client";

import {
  AlertCircle,
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Info,
  Trash2,
  X
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

import {
  clearNotificationHistory,
  markAllNotificationsRead,
  markNotificationRead,
  removeNotificationHistoryItem,
  useNotifications,
  type NotificationHistoryItem
} from "@/lib/notifications";

import { AnimatedList, AnimatedListItem } from "./animated-list";

function formatNotificationTime(timestamp: number, now: number): string {
  const diffSeconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSeconds < 45) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata"
  }).format(new Date(timestamp));
}

function renderHistoryIcon(variant: NotificationHistoryItem["variant"]): ReactNode {
  switch (variant) {
    case "success":
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-income" aria-hidden="true" />;
    case "info":
      return <Info className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />;
    case "warning":
      return <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />;
    case "error":
      return <AlertCircle className="h-4 w-4 shrink-0 text-expense" aria-hidden="true" />;
  }
}

export type NotificationCenterProps = Readonly<{
  className?: string;
}>;

/**
 * React Bits-inspired NotificationCenter trigger + AnimatedList activity popover.
 * Captures every action notification triggered through @/lib/toast.
 */
export function NotificationCenter({ className = "" }: NotificationCenterProps): ReactNode {
  const { history, unreadCount } = useNotifications();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const headingId = useId();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event: PointerEvent): void {
      const target = event.target;
      if (
        target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: globalThis.KeyboardEvent): void {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);
  const triggerLabel = unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications";

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={triggerLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Action notifications"
        className="glass-card relative grid h-10 w-10 place-items-center rounded-full text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:h-9 md:w-9"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        <AnimatePresence>
          {unreadCount > 0 ? (
            <motion.span
              key={badgeText}
              data-testid="notification-unread-badge"
              initial={reduced ? { opacity: 1 } : { scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
              transition={
                reduced ? { duration: 0.1 } : { type: "spring", stiffness: 500, damping: 28 }
              }
              className="absolute -top-1 -right-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 font-mono text-[10px] leading-none font-bold text-accent-foreground shadow-sm"
            >
              {badgeText}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-labelledby={headingId}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={reduced ? { duration: 0.1 } : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="glass-card fixed inset-x-3 top-16 z-[65] overflow-hidden rounded-2xl border border-line-strong bg-surface-elevated/95 shadow-2xl backdrop-blur-2xl md:absolute md:inset-x-auto md:top-full md:right-0 md:mt-2 md:w-[380px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div className="flex items-center gap-2">
                <h2
                  id={headingId}
                  className="text-xs font-semibold tracking-wide text-foreground uppercase"
                >
                  Notifications
                </h2>
                {unreadCount > 0 ? (
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 font-mono text-2xs font-semibold text-accent">
                    {unreadCount} new
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={unreadCount === 0}
                  onClick={() => markAllNotificationsRead()}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-2xs font-medium text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mark read</span>
                </button>
                <button
                  type="button"
                  disabled={history.length === 0}
                  onClick={() => clearNotificationHistory()}
                  aria-label="Clear notifications"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-2xs font-medium text-foreground-muted transition-colors hover:bg-surface-muted hover:text-expense disabled:pointer-events-none disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Body */}
            {history.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <span className="grid h-10 w-10 place-items-center rounded-2xl border border-line bg-surface-muted/60 text-foreground-muted">
                  <BellOff className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-medium text-foreground">No notifications yet</p>
                <p className="mt-1 max-w-[240px] text-xs text-foreground-muted">
                  Confirmations, errors, and alerts from your actions appear here.
                </p>
              </div>
            ) : (
              <AnimatedList className="custom-scrollbar max-h-[min(60vh,400px)] divide-y divide-line overflow-y-auto">
                {history.map((item, index) => (
                  <AnimatedListItem key={String(item.id)} index={index}>
                    <div
                      className={`group flex items-start gap-3 px-4 py-3 transition-colors ${
                        item.read ? "bg-transparent" : "bg-accent/[0.04]"
                      } hover:bg-surface-muted/40`}
                    >
                      <span className="mt-0.5">{renderHistoryIcon(item.variant)}</span>

                      <div
                        className="min-w-0 flex-1"
                        onClick={() => {
                          if (!item.read) markNotificationRead(item.id);
                        }}
                      >
                        <div className="flex items-center gap-2">
                          {item.read ? null : (
                            <span
                              aria-label="Unread"
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                            />
                          )}
                          <p className="text-xs font-medium text-foreground">{item.title}</p>
                        </div>

                        {item.description === undefined ? null : (
                          <p className="mt-0.5 text-xs text-foreground-muted">{item.description}</p>
                        )}

                        <div className="mt-1 flex items-center gap-2">
                          <span className="font-mono text-2xs text-foreground-muted/80">
                            {formatNotificationTime(item.createdAt, now)}
                          </span>

                          {item.action === undefined ? null : (
                            <button
                              type="button"
                              onClick={() => {
                                markNotificationRead(item.id);
                                item.action?.onClick();
                                setOpen(false);
                              }}
                              className="font-mono text-2xs font-semibold text-accent hover:underline"
                            >
                              {item.action.label}
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeNotificationHistoryItem(item.id)}
                        aria-label="Remove notification"
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-foreground-muted/70 opacity-70 transition-opacity hover:bg-surface-muted hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </AnimatedListItem>
                ))}
              </AnimatedList>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
