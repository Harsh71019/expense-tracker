import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ChangePasswordCard } from "./change-password-card";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  isPending: false,
  toastError: vi.fn(),
  toastSuccess: vi.fn()
}));

vi.mock("../hooks/use-sessions", () => ({
  useChangePassword: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: mocks.isPending
  })
}));

vi.mock("@/lib/toast", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess }
}));

describe("ChangePasswordCard", () => {
  beforeEach(() => {
    mocks.isPending = false;
    mocks.mutateAsync.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
  });

  it("validates password confirmation mismatch before calling changePassword", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordCard />);

    await user.type(screen.getByLabelText("Current password"), "old-password-1");
    await user.type(screen.getByLabelText("New password"), "new-password-1");
    await user.type(screen.getByLabelText("Confirm new password"), "different-pass");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "New password and confirmation do not match."
    );
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("submits valid password updates and resets fields", async () => {
    const user = userEvent.setup();
    mocks.mutateAsync.mockResolvedValue(undefined);
    render(<ChangePasswordCard />);

    await user.type(screen.getByLabelText("Current password"), "old-password-1");
    await user.type(screen.getByLabelText("New password"), "new-password-2");
    await user.type(screen.getByLabelText("Confirm new password"), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      currentPassword: "old-password-1",
      newPassword: "new-password-2",
      revokeOtherSessions: true
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Password updated");
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });
});
