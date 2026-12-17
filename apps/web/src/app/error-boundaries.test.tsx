import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import AppSegmentError from "./(app)/error";
import GlobalError from "./global-error";
import RouteError from "./error";

const mocks = vi.hoisted(() => ({ captureException: vi.fn(() => "abcdef123") }));

vi.mock("@sentry/nextjs", () => ({ captureException: mocks.captureException }));

describe("error boundaries", () => {
  it("reports and resets an app shell segment error with dashboard recovery", async () => {
    const reset = vi.fn();
    const user = userEvent.setup();
    render(<AppSegmentError error={new Error("Broken view")} reset={reset} />);

    expect(await screen.findByText("ref abcdef")).toBeVisible();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledOnce();
  });

  it("reports and resets a route error", async () => {
    const reset = vi.fn();
    const user = userEvent.setup();
    render(<RouteError error={new Error("Broken")} reset={reset} />);

    expect(await screen.findByText("ref abcdef")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledOnce();
  });

  it("reports and resets a global error", async () => {
    const reset = vi.fn();
    const user = userEvent.setup();
    render(<GlobalError error={new Error("Broken")} reset={reset} />);

    expect(await screen.findByText("ref abcdef")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(reset).toHaveBeenCalledOnce();
  });
});
