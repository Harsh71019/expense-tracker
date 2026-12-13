import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { AppShell } from "../app-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));

const auroraPropsSpy = vi.hoisted(() => vi.fn());

vi.mock("@/components/bits", () => ({
  Aurora: (props: Record<string, unknown>) => {
    auroraPropsSpy(props);
    return null;
  },
  LineSidebar: () => <nav aria-label="Primary navigation" />,
  NotificationCenter: () => <button type="button" aria-label="Notifications" />
}));

vi.mock("@/components/mobile-bottom-nav", () => ({
  MobileBottomNav: () => <nav>Mobile navigation</nav>
}));

vi.mock("@/features/transactions/components/create-txn-sheet", () => ({
  CreateTxnSheet: () => null
}));

vi.mock("@/components/ui/command-palette", () => ({ CommandPalette: () => null }));
vi.mock("@/components/ui/keyboard-shortcuts-dialog", () => ({
  KeyboardShortcutsDialog: () => null
}));

describe("AppShell", () => {
  beforeEach(() => {
    window.localStorage.clear();
    auroraPropsSpy.mockClear();
  });

  it("omits theme and visibility toggles from the sidebar and renders the visibility button outside it", async () => {
    const user = userEvent.setup();

    render(
      <PrivacyProvider>
        <AppShell email="harsh@example.com" theme="dark">
          <p>Content</p>
        </AppShell>
      </PrivacyProvider>
    );

    const sidebar = screen.getByRole("complementary");
    expect(within(sidebar).queryByRole("button", { name: /theme/i })).toBeNull();
    expect(
      within(sidebar).queryByRole("button", { name: /hide amounts|show amounts/i })
    ).toBeNull();
    expect(within(sidebar).getByText("harsh@example.com")).toBeVisible();

    const visibilityButtons = screen.getAllByRole("button", { name: "Hide amounts" });
    expect(visibilityButtons.length).toBeGreaterThan(0);

    const desktopVisibilityButton = visibilityButtons.find((btn) =>
      btn.textContent?.includes("Visible")
    );
    expect(desktopVisibilityButton).toBeDefined();

    if (desktopVisibilityButton !== undefined) {
      await user.click(desktopVisibilityButton);
      expect(desktopVisibilityButton).toHaveTextContent("Hidden");
      expect(desktopVisibilityButton).toHaveAttribute("aria-label", "Show amounts");
      expect(desktopVisibilityButton).toHaveAttribute("aria-pressed", "true");
    }
  });

  it("passes custom auroraStops to the Aurora backdrop", () => {
    render(
      <PrivacyProvider>
        <AppShell
          email="harsh@example.com"
          theme="dark"
          auroraStops={["#f97316", "#ec4899", "#8b5cf6"]}
        >
          <p>Content</p>
        </AppShell>
      </PrivacyProvider>
    );

    expect(auroraPropsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        colorStops: ["#f97316", "#ec4899", "#8b5cf6"]
      })
    );
  });
});
