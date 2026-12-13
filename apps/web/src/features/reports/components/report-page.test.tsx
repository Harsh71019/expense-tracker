import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Account, MonthlyReport } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ReportPage } from "./report-page";

const mocks = vi.hoisted(() => {
  const rollupsByMonth = new Map<string, MonthlyReport | null>();
  return { rollupsByMonth, isLoading: false, replace: vi.fn() };
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));

vi.mock("../hooks/use-monthly-rollup", () => ({
  useMonthlyRollup: (month: string) => ({
    data: mocks.rollupsByMonth.get(month),
    isLoading: mocks.isLoading
  })
}));
vi.mock("../hooks/use-reports-overview", () => ({
  useReportsOverview: () => ({
    data: undefined,
    isLoading: mocks.isLoading
  })
}));
vi.mock("@/features/accounts", (): { useAccounts: () => { data: Account[] } } => ({
  useAccounts: () => ({ data: [] })
}));

function rollup(month: string): MonthlyReport {
  return {
    userId: "u1",
    month,
    byCategory: [{ spentMinor: 100_000, incomeMinor: 0, txnCount: 3 }],
    byAccount: [],
    totalExpenseMinor: 100_000,
    totalIncomeMinor: 200_000,
    totalCashOutflowMinor: 100_000,
    totalConsumptionMinor: 100_000,
    totalAssetFundingMinor: 0,
    consumptionByCategory: [{ spentMinor: 100_000, incomeMinor: 0, txnCount: 3 }],
    consumptionTree: [
      {
        depth: 0,
        name: "Uncategorized",
        isArchived: false,
        directSpentMinor: 100_000,
        directIncomeMinor: 0,
        directTxnCount: 3,
        totalSpentMinor: 100_000,
        totalIncomeMinor: 0,
        totalTxnCount: 3
      }
    ],
    formulaVersion: 2,
    computedAt: new Date("2026-07-01T02:15:00.000Z")
  };
}

describe("ReportPage", () => {
  beforeEach(() => {
    mocks.rollupsByMonth.clear();
    mocks.isLoading = false;
    mocks.replace.mockReset();
  });

  it("shows the full report body when a rollup is available", () => {
    mocks.rollupsByMonth.set("2026-06", rollup("2026-06"));
    render(<ReportPage initialMonth="2026-06" initialRollup={rollup("2026-06")} />);

    expect(screen.getByRole("heading", { name: "Monthly report" })).toBeVisible();
    expect(screen.getByText("CONSUMPTION")).toBeVisible();
    expect(screen.getByText("Spend by category")).toBeVisible();
    expect(screen.getByText("Category breakdown")).toBeVisible();
    expect(screen.getByText("Net flow by account")).toBeVisible();
    expect(screen.getByRole("link", { name: "Monthly budgets" })).toHaveAttribute(
      "href",
      "/budgets"
    );
  });

  it("links to spending patterns for mobile discoverability", () => {
    mocks.rollupsByMonth.set("2026-06", rollup("2026-06"));
    render(<ReportPage initialMonth="2026-06" initialRollup={rollup("2026-06")} />);

    expect(screen.getByRole("link", { name: /Spending patterns/ })).toHaveAttribute(
      "href",
      "/spending-warnings"
    );
  });

  it("shows the empty state when there is no rollup for the month", () => {
    mocks.rollupsByMonth.set("2026-06", null);
    render(<ReportPage initialMonth="2026-06" initialRollup={null} />);
    expect(screen.getByText("No rollup for June 2026")).toBeVisible();
  });

  it("shows a loading message while the rollup is in flight", () => {
    mocks.isLoading = true;
    render(<ReportPage initialMonth="2026-06" initialRollup={null} />);
    expect(screen.getByText("Loading…")).toBeVisible();
  });

  it("switches months via the selector and reflects the new rollup", async () => {
    const user = userEvent.setup();
    mocks.rollupsByMonth.set("2026-06", rollup("2026-06"));
    mocks.rollupsByMonth.set("2026-05", null);
    render(<ReportPage initialMonth="2026-06" initialRollup={rollup("2026-06")} />);

    expect(screen.getByText("CONSUMPTION")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "May 26" }));
    expect(screen.getByText("No rollup for May 2026")).toBeVisible();
    expect(mocks.replace).toHaveBeenCalledWith("/reports?month=2026-05", { scroll: false });
  });
});
