import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { DialogSurface } from "../dialog-surface";

function DialogHarness(): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open dialog
      </button>
      {open ? (
        <DialogSurface labelledBy="test-dialog-title" onClose={() => setOpen(false)}>
          <h2 id="test-dialog-title">Test dialog</h2>
          <button type="button">First action</button>
          <button type="button">Last action</button>
        </DialogSurface>
      ) : null}
    </>
  );
}

function NestedDialogHarness(): ReactNode {
  const [parentOpen, setParentOpen] = useState(false);
  const [childOpen, setChildOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setParentOpen(true)}>
        Open parent
      </button>
      {parentOpen ? (
        <DialogSurface labelledBy="parent-title" onClose={() => setParentOpen(false)}>
          <h2 id="parent-title">Parent dialog</h2>
          <button type="button" onClick={() => setChildOpen(true)}>
            Open confirmation
          </button>
          {childOpen ? (
            <DialogSurface labelledBy="child-title" onClose={() => setChildOpen(false)}>
              <h2 id="child-title">Child dialog</h2>
              <button type="button">Confirm action</button>
            </DialogSurface>
          ) : null}
        </DialogSurface>
      ) : null}
    </>
  );
}

function DrawerHarness(): ReactNode {
  return (
    <DialogSurface variant="drawer" labelledBy="drawer-title" onClose={() => undefined}>
      <h2 id="drawer-title">Mobile drawer</h2>
    </DialogSurface>
  );
}

describe("DialogSurface", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("locks page scroll, closes with Escape, and returns focus", async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    const opener = screen.getByRole("button", { name: "Open dialog" });
    await user.click(opener);

    expect(screen.getByRole("dialog", { name: "Test dialog" })).toBeVisible();
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByRole("button", { name: "First action" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Test dialog" })).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(opener).toHaveFocus();
  });

  it("keeps Tab focus inside the dialog", async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    await user.click(screen.getByRole("button", { name: "Open dialog" }));
    const first = screen.getByRole("button", { name: "First action" });
    const last = screen.getByRole("button", { name: "Last action" });

    last.focus();
    await user.tab();
    expect(first).toHaveFocus();

    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("closes only the topmost dialog with Escape", async () => {
    const user = userEvent.setup();
    render(<NestedDialogHarness />);

    await user.click(screen.getByRole("button", { name: "Open parent" }));
    await user.click(screen.getByRole("button", { name: "Open confirmation" }));
    expect(screen.getByRole("dialog", { name: "Child dialog" })).toBeVisible();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Child dialog" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Parent dialog" })).toBeVisible();
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("uses a bottom sheet on phones and preserves the desktop side drawer", () => {
    render(<DrawerHarness />);

    const drawer = screen.getByRole("dialog", { name: "Mobile drawer" });
    expect(drawer).toHaveClass("max-h-[92dvh]", "rounded-t-3xl", "animate-sheet-in");
    expect(drawer).toHaveClass("sm:h-dvh", "sm:rounded-none", "sm:animate-drawer-in");
  });

  it("omits default padding when panelClassName provides custom padding", () => {
    render(
      <DialogSurface
        labelledBy="custom-pad-title"
        onClose={() => undefined}
        panelClassName="sm:max-w-lg p-0 overflow-hidden"
      >
        <h2 id="custom-pad-title">Custom padding</h2>
      </DialogSurface>
    );

    const dialog = screen.getByRole("dialog", { name: "Custom padding" });
    expect(dialog).toHaveClass("p-0", "sm:max-w-lg");
    expect(dialog).not.toHaveClass("p-5");
    expect(dialog).not.toHaveClass("sm:p-7");
  });
});
