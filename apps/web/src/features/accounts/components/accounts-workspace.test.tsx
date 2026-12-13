import type { AccountOverviewItem, AccountsOverview } from "@treasury-ops/shared";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { AccountsWorkspace } from "./accounts-workspace";

const mocks = vi.hoisted(() => ({
  overview: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  archive: vi.fn(),
  updateCardConfig: vi.fn()
}));

vi.mock("../hooks/use-accounts-overview", () => ({
  useAccountsOverview: (
    range: string,
    includeArchived: boolean,
    initial: AccountsOverview | null
  ) => mocks.overview(range, includeArchived, initial)
}));
vi.mock("../hooks/use-create-account", () => ({
  useCreateAccount: () => ({ mutateAsync: mocks.create, isPending: false })
}));
vi.mock("../hooks/use-update-account", () => ({
  useUpdateAccount: () => ({ mutateAsync: mocks.update, isPending: false })
}));
vi.mock("../hooks/use-archive-account", () => ({
  useArchiveAccount: () => ({ mutateAsync: mocks.archive, isPending: false })
}));
vi.mock("../hooks/use-update-credit-card-config", () => ({
  useUpdateCreditCardConfig: () => ({ mutateAsync: mocks.updateCardConfig, isPending: false })
}));

const bankAccount: AccountOverviewItem = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "u1",
  name: "HDFC Salary",
  type: "bank",
  currency: "INR",
  openingBalanceMinor: 5000000,
  balanceMinor: 12500000,
  isArchived: false,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-10T00:00:00.000Z"),
  periodInflowMinor: 9000000,
  periodOutflowMinor: 1500000,
  periodNetMinor: 7500000,
  transactionCount: 14,
  lastActivityAt: new Date("2026-12-12T10:00:00.000Z"),
  sharePct: 100,
  sparkline: [
    { period: "2026-11-14", balanceMinor: 5000000 },
    { period: "2026-12-13", balanceMinor: 12500000 }
  ],
  unpaidBill: null
};

const creditCard: AccountOverviewItem = {
  id: "22222222-2222-4222-8222-222222222222",
  userId: "u1",
  name: "Regalia Gold",
  type: "credit_card",
  currency: "INR",
  openingBalanceMinor: 0,
  balanceMinor: -1850000,
  creditCardConfig: {
    statementDay: 15,
    dueDay: 5,
    nextStatementAt: new Date("2026-12-15T18:30:00.000Z")
  },
  isArchived: false,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-10T00:00:00.000Z"),
  periodInflowMinor: 0,
  periodOutflowMinor: 1850000,
  periodNetMinor: -1850000,
  transactionCount: 9,
  lastActivityAt: new Date("2026-12-11T10:00:00.000Z"),
  sharePct: 100,
  sparkline: [
    { period: "2026-11-14", balanceMinor: 0 },
    { period: "2026-12-13", balanceMinor: -1850000 }
  ],
  unpaidBill: {
    billId: "33333333-3333-4333-8333-333333333333",
    amountDueMinor: 1850000,
    remainingMinor: 1850000,
    dueDate: new Date("2027-01-05T00:00:00.000Z")
  }
};

const sampleOverview: AccountsOverview = {
  range: "30d",
  from: new Date("2026-11-14T00:00:00.000Z"),
  to: new Date("2026-12-13T23:59:59.999Z"),
  summary: {
    netPositionMinor: 10650000,
    totalAssetsMinor: 12500000,
    totalLiabilitiesMinor: 1850000,
    liquidCashMinor: 12500000,
    investmentBalanceMinor: 0,
    creditCardDebtMinor: 1850000,
    unpaidCardBillsMinor: 1850000,
    unpaidCardBillsCount: 1,
    periodInflowMinor: 9000000,
    periodOutflowMinor: 3350000,
    periodNetMinor: 5650000,
    activeCount: 2,
    archivedCount: 0
  },
  byType: [
    {
      type: "bank",
      count: 1,
      balanceMinor: 12500000,
      inflowMinor: 9000000,
      outflowMinor: 1500000,
      sharePct: 87.1
    },
    {
      type: "credit_card",
      count: 1,
      balanceMinor: -1850000,
      inflowMinor: 0,
      outflowMinor: 1850000,
      sharePct: 12.9
    }
  ],
  accounts: [bankAccount, creditCard]
};

const emptyOverview: AccountsOverview = {
  ...sampleOverview,
  summary: {
    netPositionMinor: 0,
    totalAssetsMinor: 0,
    totalLiabilitiesMinor: 0,
    liquidCashMinor: 0,
    investmentBalanceMinor: 0,
    creditCardDebtMinor: 0,
    unpaidCardBillsMinor: 0,
    unpaidCardBillsCount: 0,
    periodInflowMinor: 0,
    periodOutflowMinor: 0,
    periodNetMinor: 0,
    activeCount: 0,
    archivedCount: 0
  },
  byType: [],
  accounts: []
};

function renderWorkspace(initialOverview: AccountsOverview | null): void {
  render(
    <PrivacyProvider>
      <AccountsWorkspace initialOverview={initialOverview} />
    </PrivacyProvider>
  );
}

describe("AccountsWorkspace", () => {
  beforeEach(() => {
    mocks.overview.mockReset();
    mocks.create.mockReset();
    mocks.update.mockReset();
    mocks.archive.mockReset();
    mocks.updateCardConfig.mockReset();
    mocks.overview.mockImplementation((_range, _includeArchived, initial) => ({
      data: initial,
      isLoading: false
    }));
  });

  it("renders treasury KPIs, hero position, and enriched account cards", () => {
    renderWorkspace(sampleOverview);

    expect(screen.getByRole("heading", { name: "Accounts" })).toBeTruthy();
    expect(screen.getByText("Treasury Position")).toBeTruthy();
    expect(screen.getByText("Liquid Cash")).toBeTruthy();
    expect(screen.getByText("Card Balances")).toBeTruthy();
    expect(screen.getAllByText("HDFC Salary").length).toBeGreaterThan(0);
    expect(screen.getByText("Regalia Gold")).toBeTruthy();
    expect(screen.getByText(/1 bill due/i)).toBeTruthy();
  });

  it("renders empty state when user has no accounts", () => {
    renderWorkspace(emptyOverview);
    expect(screen.getByText("No accounts yet")).toBeTruthy();
    expect(screen.getByRole("button", { name: /create account/i })).toBeTruthy();
  });

  it("filters accounts by search query and type", () => {
    renderWorkspace(sampleOverview);

    const searchInput = screen.getByLabelText("Search accounts");
    fireEvent.change(searchInput, { target: { value: "Regalia" } });
    expect(screen.getByText("Regalia Gold")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Inspect" })).toBeTruthy();
    expect(screen.queryByLabelText("Rename HDFC Salary")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /reset filters/i }));
    expect(screen.getByLabelText("Rename HDFC Salary")).toBeTruthy();
  });

  it("opens rename dialog and submits updated name", async () => {
    mocks.update.mockResolvedValue({ ...bankAccount, name: "HDFC Main" });
    renderWorkspace(sampleOverview);

    fireEvent.click(screen.getByLabelText("Rename HDFC Salary"));
    const input = screen.getByLabelText("New name");
    fireEvent.change(input, { target: { value: "HDFC Main" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));

    await waitFor(() => {
      expect(mocks.update).toHaveBeenCalledWith({
        accountId: bankAccount.id,
        input: { name: "HDFC Main" }
      });
    });
  });

  it("opens archive confirmation dialog and confirms archive", async () => {
    mocks.archive.mockResolvedValue(undefined);
    renderWorkspace(sampleOverview);

    fireEvent.click(screen.getByLabelText("Archive HDFC Salary"));
    expect(screen.getByText("Archive HDFC Salary?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Archive account" }));

    await waitFor(() => {
      expect(mocks.archive).toHaveBeenCalledWith(bankAccount.id);
    });
  });

  it("opens create account drawer and submits new bank account", async () => {
    mocks.create.mockResolvedValue(bankAccount);
    renderWorkspace(emptyOverview);

    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    fireEvent.change(screen.getByLabelText("Account name"), {
      target: { value: "ICICI Savings" }
    });
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Create account" })
    );

    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "ICICI Savings",
          type: "bank",
          openingBalanceMinor: 0
        })
      );
    });
  });
});
