import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CreateTxnSheet } from "./create-txn-sheet";

const mocks = vi.hoisted(() => ({
  mutateAsync:
    vi.fn<
      (input: {
        accountId: string;
        categoryId?: string;
        type: "expense" | "income";
        amountMinor: number;
        occurredAt: Date;
        description: string;
        tags: string[];
        idempotencyKey: string;
      }) => Promise<unknown>
    >(),
  accounts: [
    {
      id: "3fa85f64-5717-4562-b3fc-2c963f66beef",
      name: "Cash",
      type: "cash" as const,
      balanceMinor: 1_000_000,
      isArchived: false
    }
  ],
  categories: [
    {
      id: "3fa85f64-5717-4562-b3fc-2c963f66beff",
      name: "Groceries",
      kind: "expense",
      isArchived: false
    },
    {
      id: "3fa85f64-5717-4562-b3fc-2c963f66bef0",
      name: "Salary",
      kind: "income",
      isArchived: false
    }
  ],
  pending: false
}));

vi.mock("@/features/accounts", () => ({ useAccounts: () => ({ data: mocks.accounts }) }));
vi.mock("@/features/categories", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/categories")>();
  return { ...actual, useCategories: () => ({ data: mocks.categories }) };
});
vi.mock("@/features/categories/hooks/use-category-recommendations", () => ({
  useCategoryRecommendations: () => ({ data: undefined, isFetching: false, isError: false })
}));
vi.mock("@/features/quick-add", () => ({
  useCreateTxn: () => ({ mutateAsync: mocks.mutateAsync, isPending: mocks.pending })
}));

describe("CreateTxnSheet", () => {
  beforeEach(() => {
    mocks.pending = false;
    mocks.mutateAsync.mockReset();
  });

  it("renders as a floating rounded right-side drawer that contains scrolling", () => {
    render(<CreateTxnSheet onClose={vi.fn()} />);

    expect(screen.getByRole("dialog")).toHaveClass(
      "max-h-[calc(100dvh-1.5rem)]",
      "sm:h-full",
      "sm:animate-drawer-in",
      "rounded-[28px]",
      "overflow-y-auto",
      "overscroll-contain"
    );
    expect(screen.getByLabelText("Date & time")).toBeInTheDocument();
  });

  it("disables Post entry until amount and description are both present", async () => {
    const user = userEvent.setup();
    render(<CreateTxnSheet onClose={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Post entry" })).toBeDisabled();

    await user.type(screen.getByLabelText("Amount"), "150");
    await user.tab();
    expect(screen.getByRole("button", { name: "Post entry" })).toBeDisabled();

    await user.type(screen.getByLabelText("Description"), "Vegetables");
    expect(screen.getByRole("button", { name: "Post entry" })).toBeEnabled();
  });

  it("posts an expense with the entered fields and an idempotency key", async () => {
    const user = userEvent.setup();
    mocks.mutateAsync.mockResolvedValue({});
    const onClose = vi.fn();
    render(<CreateTxnSheet onClose={onClose} />);

    await user.click(screen.getByRole("combobox", { name: "Account" }));
    await user.click(screen.getByRole("option", { name: mocks.accounts[0]?.name ?? "" }));
    await user.type(screen.getByLabelText("Amount"), "150");
    await user.tab();
    await user.click(screen.getByRole("combobox", { name: "Category" }));
    await user.click(screen.getByRole("option", { name: mocks.categories[0]?.name ?? "" }));
    await user.type(screen.getByLabelText("Description"), "Vegetables");
    await user.click(screen.getByRole("button", { name: "Post entry" }));

    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: mocks.accounts[0]?.id,
        categoryId: mocks.categories[0]?.id,
        type: "expense",
        amountMinor: 15_000,
        description: "Vegetables",
        idempotencyKey: expect.any(String)
      })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("filters the category list by the selected type", async () => {
    const user = userEvent.setup();
    render(<CreateTxnSheet onClose={vi.fn()} />);

    await user.click(screen.getByRole("combobox", { name: "Category" }));
    expect(screen.getByRole("option", { name: "Groceries" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Salary" })).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Income" }));
    await user.click(screen.getByRole("combobox", { name: "Category" }));
    expect(screen.getByRole("option", { name: "Salary" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Groceries" })).not.toBeInTheDocument();
  });

  it("closes without posting on Cancel", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<CreateTxnSheet onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("autofocuses the Amount input on open and evaluates math expressions with presets", async () => {
    const user = userEvent.setup();
    render(<CreateTxnSheet onClose={vi.fn()} />);

    const amountInput = screen.getByLabelText("Amount");
    expect(amountInput).toHaveFocus();

    await user.type(amountInput, "250+180");
    expect(screen.getByText("= ₹430.00")).toBeInTheDocument();

    await user.tab();
    expect(amountInput).toHaveValue("430.00");

    await user.click(screen.getByRole("button", { name: "+₹100" }));
    expect(amountInput).toHaveValue("530.00");

    await user.click(screen.getByRole("button", { name: "Clear amount" }));
    expect(amountInput).toHaveValue("");
  });

  it("displays a live projected balance preview for the selected account", async () => {
    const user = userEvent.setup();
    render(<CreateTxnSheet onClose={vi.fn()} />);

    expect(screen.getByText("₹10,000.00")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Amount"), "150");
    expect(screen.getByText("₹9,850.00")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Income" }));
    expect(screen.getByText("₹10,150.00")).toBeInTheDocument();
  });

  it("supports adding tags and posting another entry with a fresh idempotency key", async () => {
    const user = userEvent.setup();
    mocks.mutateAsync.mockResolvedValue({});
    const onClose = vi.fn();
    render(<CreateTxnSheet onClose={onClose} />);

    await user.type(screen.getByLabelText("Amount"), "200");
    await user.type(screen.getByLabelText("Description"), "Coffee");
    await user.click(screen.getByRole("button", { name: /Add tags/i }));
    await user.type(screen.getByLabelText("Tags (optional)"), "commute{Enter}");
    expect(screen.getByText("#commute")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Post and add another" }));

    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    const firstCall = mocks.mutateAsync.mock.calls[0]?.[0];
    expect(firstCall?.amountMinor).toBe(20_000);
    expect(firstCall?.tags).toEqual(["commute"]);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Amount")).toHaveValue("");
    expect(screen.getByLabelText("Description")).toHaveValue("");

    await user.type(screen.getByLabelText("Amount"), "75");
    await user.type(screen.getByLabelText("Description"), "Chai");
    await user.click(screen.getByRole("button", { name: "Post entry" }));

    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
    const secondCall = mocks.mutateAsync.mock.calls[1]?.[0];
    expect(secondCall?.amountMinor).toBe(7_500);
    expect(secondCall?.idempotencyKey).not.toBe(firstCall?.idempotencyKey);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
