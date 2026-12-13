import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";

export type NotificationId = string | number;

export type NotificationVariant = "success" | "info" | "warning" | "error" | "loading";

export type NotificationContent = ReactNode | (() => ReactNode);

export type NotificationAction = Readonly<{
  label: string;
  onClick: () => void;
}>;

export type NotificationOptions = Readonly<{
  id?: NotificationId;
  description?: NotificationContent;
  duration?: number;
  action?: NotificationAction;
  cancel?: NotificationAction;
  dismissible?: boolean;
  onDismiss?: (id: NotificationId) => void;
  onAutoClose?: (id: NotificationId) => void;
}>;

export type ToastItem = Readonly<{
  id: NotificationId;
  variant: NotificationVariant;
  title: ReactNode;
  description?: ReactNode;
  duration: number;
  action?: NotificationAction;
  cancel?: NotificationAction;
  dismissible: boolean;
  createdAt: number;
  updatedAt: number;
  onDismiss?: (id: NotificationId) => void;
  onAutoClose?: (id: NotificationId) => void;
}>;

export type NotificationHistoryItem = Readonly<{
  id: NotificationId;
  variant: Exclude<NotificationVariant, "loading">;
  title: ReactNode;
  description?: ReactNode;
  action?: NotificationAction;
  createdAt: number;
  read: boolean;
}>;

export type NotificationsSnapshot = Readonly<{
  activeToasts: readonly ToastItem[];
  history: readonly NotificationHistoryItem[];
  unreadCount: number;
}>;

export const NOTIFICATION_DURATION_MS = {
  success: 4_000,
  info: 5_000,
  warning: 7_000,
  error: 8_000,
  loading: Number.POSITIVE_INFINITY
} as const satisfies Record<NotificationVariant, number>;

const MAX_ACTIVE_TOASTS = 4;
const MAX_HISTORY_ITEMS = 50;

const SERVER_SNAPSHOT: NotificationsSnapshot = {
  activeToasts: [],
  history: [],
  unreadCount: 0
};

type Listener = () => void;

let sequence = 0;
let snapshot: NotificationsSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<Listener>();

function nextId(): string {
  sequence += 1;
  return `notif-${sequence}`;
}

function resolveContent(content: NotificationContent): ReactNode {
  return typeof content === "function" ? content() : content;
}

function resolveOptionalContent(content: NotificationContent | undefined): ReactNode | undefined {
  if (content === undefined) return undefined;
  return resolveContent(content);
}

function buildSnapshot(
  activeToasts: readonly ToastItem[],
  history: readonly NotificationHistoryItem[]
): NotificationsSnapshot {
  let unreadCount = 0;
  for (const item of history) {
    if (!item.read) unreadCount += 1;
  }
  return { activeToasts, history, unreadCount };
}

function emit(next: NotificationsSnapshot): void {
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function buildToastItem(
  id: NotificationId,
  variant: NotificationVariant,
  title: NotificationContent,
  options: NotificationOptions | undefined,
  now: number,
  existingCreatedAt?: number
): ToastItem {
  const resolvedTitle = resolveContent(title);
  const resolvedDescription = resolveOptionalContent(options?.description);
  const duration = options?.duration ?? NOTIFICATION_DURATION_MS[variant];

  return {
    id,
    variant,
    title: resolvedTitle,
    ...(resolvedDescription === undefined ? {} : { description: resolvedDescription }),
    duration,
    ...(options?.action === undefined ? {} : { action: options.action }),
    ...(options?.cancel === undefined ? {} : { cancel: options.cancel }),
    dismissible: options?.dismissible ?? true,
    createdAt: existingCreatedAt ?? now,
    updatedAt: now,
    ...(options?.onDismiss === undefined ? {} : { onDismiss: options.onDismiss }),
    ...(options?.onAutoClose === undefined ? {} : { onAutoClose: options.onAutoClose })
  };
}

function upsertHistory(
  history: readonly NotificationHistoryItem[],
  toastItem: ToastItem
): readonly NotificationHistoryItem[] {
  if (toastItem.variant === "loading") {
    return history;
  }

  const entry: NotificationHistoryItem = {
    id: toastItem.id,
    variant: toastItem.variant,
    title: toastItem.title,
    ...(toastItem.description === undefined ? {} : { description: toastItem.description }),
    ...(toastItem.action === undefined ? {} : { action: toastItem.action }),
    createdAt: toastItem.updatedAt,
    read: false
  };

  const withoutExisting = history.filter((item) => item.id !== toastItem.id);
  return [entry, ...withoutExisting].slice(0, MAX_HISTORY_ITEMS);
}

export function pushNotification(
  variant: NotificationVariant,
  title: NotificationContent,
  options?: NotificationOptions
): NotificationId {
  const now = Date.now();
  const id = options?.id ?? nextId();
  const existingIndex = snapshot.activeToasts.findIndex((item) => item.id === id);

  let nextActive: ToastItem[];
  let item: ToastItem;

  if (existingIndex >= 0) {
    const existing = snapshot.activeToasts[existingIndex];
    item = buildToastItem(id, variant, title, options, now, existing?.createdAt);
    nextActive = snapshot.activeToasts.map((entry, idx) => (idx === existingIndex ? item : entry));
  } else {
    item = buildToastItem(id, variant, title, options, now);
    nextActive = [...snapshot.activeToasts, item];
    if (nextActive.length > MAX_ACTIVE_TOASTS) {
      nextActive = nextActive.slice(nextActive.length - MAX_ACTIVE_TOASTS);
    }
  }

  const nextHistory = upsertHistory(snapshot.history, item);
  emit(buildSnapshot(nextActive, nextHistory));
  return id;
}

export function dismissNotification(
  id?: NotificationId,
  reason: "user" | "auto" = "user"
): NotificationId {
  if (id === undefined) {
    for (const item of snapshot.activeToasts) {
      if (reason === "auto") {
        item.onAutoClose?.(item.id);
      } else {
        item.onDismiss?.(item.id);
      }
    }
    if (snapshot.activeToasts.length > 0) {
      emit(buildSnapshot([], snapshot.history));
    }
    return "";
  }

  const target = snapshot.activeToasts.find((item) => item.id === id);
  if (target !== undefined) {
    if (reason === "auto") {
      target.onAutoClose?.(target.id);
    } else {
      target.onDismiss?.(target.id);
    }
    const nextActive = snapshot.activeToasts.filter((item) => item.id !== id);
    emit(buildSnapshot(nextActive, snapshot.history));
  }

  return id;
}

export function markNotificationRead(id: NotificationId): void {
  let changed = false;
  const nextHistory = snapshot.history.map((item) => {
    if (item.id === id && !item.read) {
      changed = true;
      return { ...item, read: true };
    }
    return item;
  });
  if (changed) {
    emit(buildSnapshot(snapshot.activeToasts, nextHistory));
  }
}

export function markAllNotificationsRead(): void {
  if (snapshot.unreadCount === 0) return;
  const nextHistory = snapshot.history.map((item) => (item.read ? item : { ...item, read: true }));
  emit(buildSnapshot(snapshot.activeToasts, nextHistory));
}

export function removeNotificationHistoryItem(id: NotificationId): void {
  const nextHistory = snapshot.history.filter((item) => item.id !== id);
  if (nextHistory.length !== snapshot.history.length) {
    emit(buildSnapshot(snapshot.activeToasts, nextHistory));
  }
}

export function clearNotificationHistory(): void {
  if (snapshot.history.length === 0) return;
  emit(buildSnapshot(snapshot.activeToasts, []));
}

export function resetNotificationsForTest(): void {
  sequence = 0;
  emit(SERVER_SNAPSHOT);
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): NotificationsSnapshot {
  return snapshot;
}

function getServerSnapshot(): NotificationsSnapshot {
  return SERVER_SNAPSHOT;
}

export function useNotifications(): NotificationsSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
