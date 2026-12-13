import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AuroraPicker } from "../aurora-picker";

vi.mock("../../../../lib/aurora-actions", () => ({
  resetAuroraPreference: vi.fn(),
  applyAuroraPreference: vi.fn(async (_previous: unknown, formData: FormData) => {
    const selection = formData.get("auroraSelection");
    const appliedKey =
      selection === "default"
        ? "default"
        : selection === "custom"
          ? `custom:${String(formData.get("auroraStop0")).slice(1)},${String(formData.get("auroraStop1")).slice(1)},${String(formData.get("auroraStop2")).slice(1)}`
          : `preset:${String(selection)}`;
    return { status: "success", message: "Applied aurora.", appliedKey };
  })
}));

describe("AuroraPicker", () => {
  it("renders presets, default stops, and disabled reset when default is active", () => {
    render(<AuroraPicker current={{ kind: "default" }} />);

    expect(screen.getByRole("heading", { name: "Aurora sky" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Northern lights/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("button", { name: /Solar flare/ })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(screen.getByLabelText("Left glow")).toHaveValue("#2b4cff");
    expect(screen.getByLabelText("Center wave")).toHaveValue("#13d1a0");
    expect(screen.getByLabelText("Right glow")).toHaveValue("#7b4dff");
    expect(screen.getByRole("button", { name: "Applied" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeDisabled();
  });

  it("allows selecting a preset and applying it", async () => {
    const user = userEvent.setup();
    render(<AuroraPicker current={{ kind: "default" }} />);

    await user.click(screen.getByRole("button", { name: /Solar flare/ }));
    expect(screen.getByRole("button", { name: /Solar flare/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByLabelText("Left glow")).toHaveValue("#f97316");
    expect(screen.getByRole("button", { name: "Apply aurora" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Apply aurora" }));
    expect(await screen.findByRole("button", { name: "Applied" })).toBeDisabled();
  });

  it("validates custom stops and reports invalid values", async () => {
    const user = userEvent.setup();
    render(<AuroraPicker current={{ kind: "preset", preset: "ocean" }} />);

    const centerInput = screen.getByLabelText("Center wave");
    await user.clear(centerInput);
    await user.type(centerInput, "not-a-color");

    expect(centerInput).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/Center wave:/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Apply aurora" })).toBeDisabled();

    await user.clear(centerInput);
    await user.type(centerInput, "#00ffcc");

    expect(centerInput).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByRole("region", { name: "Aurora preview" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Apply aurora" })).toBeEnabled();
  });

  it("loads saved custom stops and enables reset", () => {
    render(<AuroraPicker current={{ kind: "custom", stops: ["#ff00aa", "#00ffcc", "#112233"] }} />);

    expect(screen.getByLabelText("Left glow")).toHaveValue("#ff00aa");
    expect(screen.getByLabelText("Center wave")).toHaveValue("#00ffcc");
    expect(screen.getByLabelText("Right glow")).toHaveValue("#112233");
    expect(screen.getByRole("button", { name: "Applied" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeEnabled();
  });
});
