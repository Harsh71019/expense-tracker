import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetNotificationsForTest } from "@/lib/notifications";
import { toast } from "@/lib/toast";

import { NotificationCenter } from "../notification-center";

describe("NotificationCenter", () => {
  beforeEach(() => {
    resetNotificationsForTest();
  });

  it("shows empty state when no notifications have been triggered", async () => {
    const user = userEvent.setup();
    render(<NotificationCenter />);

    const trigger = screen.getByRole("button", { name: "Notifications" });
    expect(screen.queryByTestId("notification-unread-badge")).toBeNull();

    await user.click(trigger);
    expect(screen.getByRole("dialog", { name: "Notifications" })).toBeVisible();
    expect(screen.getByText("No notifications yet")).toBeVisible();
  });

  it("tracks action notifications, marks read, removes items, and clears all", async () => {
    const user = userEvent.setup();
    const actionSpy = vi.fn();

    render(<NotificationCenter />);

    act(() => {
      toast.success("Goal created", { description: "Emergency Fund" });
      toast.warning("Budget pacing high", {
        action: { label: "Open budget", onClick: actionSpy }
      });
    });

    const badge = screen.getByTestId("notification-unread-badge");
    expect(badge).toHaveTextContent("2");

    await user.click(screen.getByRole("button", { name: "Notifications (2 unread)" }));
    expect(screen.getByText("Goal created")).toBeVisible();
    expect(screen.getByText("Emergency Fund")).toBeVisible();
    expect(screen.getByText("Budget pacing high")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Mark read" }));
    await waitFor(() => {
      expect(screen.queryByTestId("notification-unread-badge")).toBeNull();
    });

    const removeButtons = screen.getAllByRole("button", { name: "Remove notification" });
    const firstRemove = removeButtons[0];
    expect(firstRemove).toBeDefined();
    if (firstRemove !== undefined) {
      await user.click(firstRemove);
    }
    expect(screen.queryByText("Budget pacing high")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Clear notifications" }));
    expect(screen.getByText("No notifications yet")).toBeVisible();
  });

  it("closes on Escape and invokes item action", async () => {
    const user = userEvent.setup();
    const actionSpy = vi.fn();

    render(<NotificationCenter />);

    act(() => {
      toast.info("Statement ready", {
        action: { label: "Review", onClick: actionSpy }
      });
    });

    await user.click(screen.getByRole("button", { name: "Notifications (1 unread)" }));
    await user.click(screen.getByRole("button", { name: "Review" }));

    expect(actionSpy).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByTestId("notification-unread-badge")).toBeNull();
    });

    await user.click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByRole("dialog")).toBeVisible();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
