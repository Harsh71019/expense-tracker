import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  NOTIFICATION_DURATION_MS,
  resetNotificationsForTest,
  useNotifications
} from "./notifications";
import { toast } from "./toast";

describe("application toast facade", () => {
  beforeEach(() => {
    resetNotificationsForTest();
  });

  it("applies default durations for success, info, warning, and error", () => {
    const { result } = renderHook(() => useNotifications());

    let successId: string | number = "";
    let errorId: string | number = "";
    act(() => {
      successId = toast.success("Saved");
      toast.info("Synced");
      toast.warning("Balance low");
      errorId = toast.error("Could not save", { id: "save-error" });
    });

    expect(successId).toBe("notif-1");
    expect(errorId).toBe("save-error");
    expect(result.current.activeToasts).toHaveLength(4);
    expect(result.current.activeToasts[0]?.duration).toBe(NOTIFICATION_DURATION_MS.success);
    expect(result.current.activeToasts[1]?.duration).toBe(NOTIFICATION_DURATION_MS.info);
    expect(result.current.activeToasts[2]?.duration).toBe(NOTIFICATION_DURATION_MS.warning);
    expect(result.current.activeToasts[3]?.duration).toBe(NOTIFICATION_DURATION_MS.error);
  });

  it("preserves caller overrides and action options", () => {
    const onClick = vi.fn();
    const { result } = renderHook(() => useNotifications());

    act(() => {
      toast.warning("Balance is low", {
        duration: 12_000,
        description: "Only ₹500 remains.",
        action: { label: "Review", onClick }
      });
    });

    const latest = result.current.activeToasts[0];
    expect(latest?.duration).toBe(12_000);
    expect(latest?.description).toBe("Only ₹500 remains.");
    expect(latest?.action?.label).toBe("Review");
  });

  it("handles loading, promise settlement, and dismissal lifecycles", async () => {
    const { result } = renderHook(() => useNotifications());

    act(() => {
      toast.loading("Saving", { id: "save" });
    });
    expect(result.current.activeToasts[0]?.variant).toBe("loading");
    expect(result.current.history).toHaveLength(0);

    act(() => {
      toast.dismiss("save");
    });
    expect(result.current.activeToasts).toHaveLength(0);

    await act(async () => {
      toast.promise(Promise.resolve("42 rows"), {
        id: "import-job",
        loading: "Importing...",
        success: (val) => `Imported ${val}`,
        error: "Import failed",
        description: "Ledger updated."
      });
      await Promise.resolve();
    });

    await vi.waitFor(() => {
      expect(result.current.activeToasts[0]?.variant).toBe("success");
    });
    expect(result.current.activeToasts[0]?.title).toBe("Imported 42 rows");
    expect(result.current.activeToasts[0]?.description).toBe("Ledger updated.");
    expect(result.current.history).toHaveLength(1);

    await act(async () => {
      toast.promise(Promise.reject(new Error("Network error")), {
        id: "failed-job",
        loading: "Retrying...",
        success: "Done",
        error: (err) => (err instanceof Error ? err.message : "Failed")
      });
      await Promise.resolve();
    });

    await vi.waitFor(() => {
      expect(result.current.activeToasts[1]?.variant).toBe("error");
    });
    expect(result.current.activeToasts[1]?.title).toBe("Network error");
  });
});
