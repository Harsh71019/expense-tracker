import type { ReactNode } from "react";

import {
  dismissNotification,
  pushNotification,
  type NotificationContent,
  type NotificationId,
  type NotificationOptions
} from "./notifications";

type PromiseToastResult<T> = ReactNode | ((value: T) => ReactNode);
type PromiseToastError = ReactNode | ((error: unknown) => ReactNode);

export type ToastOptions = NotificationOptions;

export type PromiseToastMessages<T> = Readonly<{
  loading: ReactNode;
  success: PromiseToastResult<T>;
  error: PromiseToastError;
  description?: PromiseToastResult<T>;
  id?: NotificationId;
}>;

/**
 * Application toast facade.
 *
 * Feature code uses this module so timing, accessibility, deduplication IDs,
 * React Bits SwipeToast popups, and the NotificationCenter action feed remain
 * centralized. Field validation stays inline beside its field; toasts are for
 * operation-level outcomes and background feedback.
 */
export const toast = {
  success(title: NotificationContent, options?: ToastOptions): NotificationId {
    return pushNotification("success", title, options);
  },
  info(title: NotificationContent, options?: ToastOptions): NotificationId {
    return pushNotification("info", title, options);
  },
  warning(title: NotificationContent, options?: ToastOptions): NotificationId {
    return pushNotification("warning", title, options);
  },
  error(title: NotificationContent, options?: ToastOptions): NotificationId {
    return pushNotification("error", title, options);
  },
  loading(title: NotificationContent, options?: ToastOptions): NotificationId {
    return pushNotification("loading", title, options);
  },
  promise<T>(task: Promise<T> | (() => Promise<T>), messages: PromiseToastMessages<T>): void {
    const id = pushNotification(
      "loading",
      messages.loading,
      messages.id === undefined ? undefined : { id: messages.id }
    );
    const pending = typeof task === "function" ? task() : task;

    void pending.then(
      (value) => {
        const title =
          typeof messages.success === "function" ? messages.success(value) : messages.success;
        const description =
          typeof messages.description === "function"
            ? messages.description(value)
            : messages.description;
        pushNotification("success", title, {
          id,
          ...(description === undefined ? {} : { description })
        });
      },
      (caught: unknown) => {
        const title =
          typeof messages.error === "function" ? messages.error(caught) : messages.error;
        pushNotification("error", title, { id });
      }
    );
  },
  dismiss(id?: NotificationId): NotificationId {
    return dismissNotification(id);
  }
} as const;
