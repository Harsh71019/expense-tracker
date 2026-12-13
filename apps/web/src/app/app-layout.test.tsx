import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AppLayout from "./(app)/layout";

const mocks = vi.hoisted(
  (): {
    redirect: ReturnType<typeof vi.fn>;
    session: { user: { id: string; email: string } } | null;
  } => ({
    redirect: vi.fn(),
    session: { user: { id: "user-1", email: "harsh@example.com" } }
  })
);

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}));

vi.mock("@/lib/api/session", () => ({ getSession: async () => mocks.session }));
vi.mock("@/lib/theme-server", () => ({ getStoredTheme: async () => "light" }));
vi.mock("@/lib/aurora-server", () => ({ getStoredAurora: async () => ({ kind: "default" }) }));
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

describe("AppLayout", () => {
  beforeEach(() => {
    mocks.redirect.mockReset();
    mocks.session = { user: { id: "user-1", email: "harsh@example.com" } };
  });

  it("renders authenticated app chrome and children", async () => {
    render(
      await AppLayout({
        children: <p>Dashboard content</p>
      })
    );

    expect(screen.getByText("Dashboard content")).toBeVisible();
    expect(screen.getByText("harsh@example.com")).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
    expect(screen.getByText("Mobile navigation")).toBeVisible();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("redirects when the API session is absent", async () => {
    mocks.session = null;
    mocks.redirect.mockImplementation((): never => {
      throw new Error("NEXT_REDIRECT");
    });

    await expect(AppLayout({ children: <p>Hidden</p> })).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });
});
