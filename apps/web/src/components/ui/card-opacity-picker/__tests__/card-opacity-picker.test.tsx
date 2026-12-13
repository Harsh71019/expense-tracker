import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CardOpacityPicker } from "../card-opacity-picker";

vi.mock("../../../../lib/card-opacity-actions", () => ({
  resetCardOpacityPreference: vi.fn(),
  applyCardOpacityPreference: vi.fn(async (_previous: unknown, formData: FormData) => {
    const value = String(formData.get("cardOpacity"));
    return {
      status: "success",
      message: `Applied ${value}% card opacity.`,
      appliedKey: value
    };
  })
}));

describe("CardOpacityPicker", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-card-opacity");
    document.documentElement.style.removeProperty("--card-opacity");
  });

  it("renders presets, slider, and disabled reset when default is active", () => {
    render(<CardOpacityPicker current={{ kind: "default" }} />);

    expect(screen.getByRole("heading", { name: "Card transparency" })).toBeVisible();
    expect(screen.getByRole("slider", { name: "Surface opacity" })).toHaveValue("85");
    expect(screen.getByRole("button", { name: "Applied" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reset to default" })).toBeDisabled();
  });

  it("live-previews and applies a preset selection", async () => {
    const user = userEvent.setup();
    render(<CardOpacityPicker current={{ kind: "default" }} />);

    await user.click(screen.getByRole("button", { name: /Frosted/ }));
    expect(screen.getByRole("button", { name: /Frosted/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("slider", { name: "Surface opacity" })).toHaveValue("65");
    expect(document.documentElement).toHaveAttribute("data-card-opacity", "custom");
    expect(document.documentElement.style.getPropertyValue("--card-opacity")).toBe("65%");
    expect(screen.getByRole("button", { name: "Apply transparency" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Apply transparency" }));
    expect(await screen.findByRole("button", { name: "Applied" })).toBeDisabled();
  });

  it("updates live preview when dragging the slider", () => {
    render(<CardOpacityPicker current={{ kind: "custom", value: 80 }} />);
    const slider = screen.getByRole("slider", { name: "Surface opacity" });

    fireEvent.change(slider, { target: { value: "50" } });

    expect(slider).toHaveValue("50");
    expect(slider).toHaveAttribute("aria-valuetext", "50% opaque");
    expect(document.documentElement.style.getPropertyValue("--card-opacity")).toBe("50%");
    expect(screen.getByRole("button", { name: "Apply transparency" })).toBeEnabled();
  });
});
