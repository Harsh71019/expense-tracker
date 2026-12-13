import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetNotificationsForTest } from "@/lib/notifications";
import { toast } from "@/lib/toast";

import { SwipeToaster } from "../swipe-toast";

describe("SwipeToaster", () => {
  beforeEach(() => {
    resetNotificationsForTest();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders themed region, variant icon, description, action button, and fuse bar", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    render(<SwipeToaster theme="dark" />);

    act(() => {
      toast.success("Transaction recorded", {
        description: "₹1,200 posted to HDFC Bank",
        action: { label: "View", onClick: onAction }
      });
    });

    const region = screen.getByLabelText("Application notifications");
    expect(region).toHaveAttribute("data-theme", "dark");
    expect(region).toHaveAttribute("data-swipe-toaster");

    const toastEl = screen.getByRole("status");
    expect(toastEl).toHaveAttribute("data-variant", "success");
    expect(toastEl.querySelector("[data-swipe-fuse]")).not.toBeNull();
    expect(screen.getByText("Transaction recorded")).toBeVisible();
    expect(screen.getByText("₹1,200 posted to HDFC Bank")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "View" }));
    expect(onAction).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.queryByText("Transaction recorded")).toBeNull();
    });
  });

  it("pauses fuse and auto-dismiss on hover and resumes on leave", async () => {
    vi.useFakeTimers();
    const onAutoClose = vi.fn();
    render(<SwipeToaster theme="light" />);

    act(() => {
      toast.info("Synced balances", { duration: 4_000, onAutoClose });
    });

    const toastEl = screen.getByRole("status");
    expect(toastEl).toHaveAttribute("data-paused", "false");

    fireEvent.mouseEnter(toastEl);
    expect(toastEl).toHaveAttribute("data-paused", "true");

    act(() => {
      vi.advanceTimersByTime(6_000);
    });
    expect(onAutoClose).not.toHaveBeenCalled();
    expect(screen.getByText("Synced balances")).toBeInTheDocument();

    fireEvent.mouseLeave(toastEl);
    expect(toastEl).toHaveAttribute("data-paused", "false");

    act(() => {
      vi.advanceTimersByTime(4_100);
    });
    expect(onAutoClose).toHaveBeenCalledOnce();

    vi.useRealTimers();
    await waitFor(() => {
      expect(screen.queryByText("Synced balances")).toBeNull();
    });
  });

  it("dismisses via close button and Escape key inside notification region", async () => {
    const user = userEvent.setup();
    render(<SwipeToaster />);

    act(() => {
      toast.error("Failed to save");
      toast.success("Saved draft");
    });

    expect(screen.getByText("Failed to save")).toBeVisible();
    expect(screen.getByText("Saved draft")).toBeVisible();

    const dismissButtons = screen.getAllByRole("button", { name: "Dismiss notification" });
    const firstDismiss = dismissButtons[0];
    expect(firstDismiss).toBeDefined();
    if (firstDismiss !== undefined) {
      await user.click(firstDismiss);
    }
    await waitFor(() => {
      expect(screen.queryByText("Failed to save")).toBeNull();
    });

    const remainingButton = screen.getByRole("button", { name: "Dismiss notification" });
    remainingButton.focus();
    fireEvent.keyDown(remainingButton, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByText("Saved draft")).toBeNull();
    });
  });
});
