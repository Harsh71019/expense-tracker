import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearNotificationHistory,
  dismissNotification,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATION_DURATION_MS,
  pushNotification,
  removeNotificationHistoryItem,
  resetNotificationsForTest,
  useNotifications
} from "./notifications";

describe("notifications store", () => {
  beforeEach(() => {
    resetNotificationsForTest();
  });

  it("caps active toasts at 4 while retaining up to 50 history items", () => {
    const { result } = renderHook(() => useNotifications());

    act(() => {
      for (let i = 1; i <= 6; i += 1) {
        pushNotification("info", `Event ${i}`);
      }
    });

    expect(result.current.activeToasts).toHaveLength(4);
    expect(result.current.activeToasts.map((t) => t.title)).toEqual([
      "Event 3",
      "Event 4",
      "Event 5",
      "Event 6"
    ]);
    expect(result.current.history).toHaveLength(6);
    expect(result.current.history[0]?.title).toBe("Event 6");
    expect(result.current.unreadCount).toBe(6);
  });

  it("deduplicates by id and excludes loading toasts from history until settled", () => {
    const { result } = renderHook(() => useNotifications());
    let id: string | number = "";

    act(() => {
      id = pushNotification("loading", "Importing CSV", { id: "import-1" });
    });

    expect(result.current.activeToasts).toHaveLength(1);
    expect(result.current.activeToasts[0]?.duration).toBe(NOTIFICATION_DURATION_MS.loading);
    expect(result.current.history).toHaveLength(0);

    act(() => {
      pushNotification("success", "Import committed", {
        id,
        description: "14 transactions posted."
      });
    });

    expect(result.current.activeToasts).toHaveLength(1);
    expect(result.current.activeToasts[0]?.variant).toBe("success");
    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0]?.title).toBe("Import committed");
    expect(result.current.history[0]?.description).toBe("14 transactions posted.");
  });

  it("invokes dismiss callbacks and manages read/clear history state", () => {
    const onDismiss = vi.fn();
    const onAutoClose = vi.fn();
    const { result } = renderHook(() => useNotifications());

    let id1: string | number = "";
    let id2: string | number = "";
    act(() => {
      id1 = pushNotification("success", "First", { onDismiss });
      id2 = pushNotification("warning", "Second", { onAutoClose });
    });
    expect(result.current.unreadCount).toBe(2);

    act(() => {
      dismissNotification(id1, "user");
    });
    expect(onDismiss).toHaveBeenCalledWith(id1);
    expect(result.current.activeToasts).toHaveLength(1);

    act(() => {
      dismissNotification(id2, "auto");
    });
    expect(onAutoClose).toHaveBeenCalledWith(id2);
    expect(result.current.activeToasts).toHaveLength(0);

    act(() => {
      markNotificationRead(id1);
    });
    expect(result.current.unreadCount).toBe(1);

    act(() => {
      markAllNotificationsRead();
    });
    expect(result.current.unreadCount).toBe(0);

    act(() => {
      removeNotificationHistoryItem(id1);
    });
    expect(result.current.history).toHaveLength(1);

    act(() => {
      clearNotificationHistory();
    });
    expect(result.current.history).toHaveLength(0);
  });
});
