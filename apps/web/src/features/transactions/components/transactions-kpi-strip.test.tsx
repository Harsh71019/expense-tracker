import type { TransactionOverview } from "@treasury-ops/shared";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { TransactionsAnalyticsPanel } from "./transactions-analytics-panel";
import { TransactionsKpiStrip } from "./transactions-kpi-strip";

const overviewFixture: TransactionOverview = {
  range: "30d",
  from: new Date("2026-11-14T00:00:00.000Z"),
  to: new Date("2026-12-13T23:59:59.999Z"),
  bucket: "day",
  summary: {
    transactionCount: 42,
    inflowMinor: 15_000_000,
    outflowMinor: 4_500_000,
    netMinor: 10_500_000,
    uncategorizedCount: 3,
    expenseCount: 15,
    avgExpenseMinor: 300_000,
    lifetimeTransactionCount: 420
  },
  cashflowSeries: [
    {
      period: "2026-12-12",
      label: "12 Dec",
      inflowMinor: 15_000_000,
      outflowMinor: 450_000,
      transactionCount: 2
    }
  ],
  topCategories: [
    {
      categoryId: "11111111-1111-4111-8111-111111111111",
      name: "Food & Dining",
      color: "#ff7a45",
      icon: "utensils",
      amountMinor: 2_000_000,
      transactionCount: 8,
      sharePct: 44.4
    }
  ],
  highestExpense: {
    id: "22222222-2222-4222-8222-222222222222",
    description: "Taj Dinner",
    amountMinor: 1_200_000,
    occurredAt: new Date("2026-12-10T14:00:00.000Z")
  }
};

describe("TransactionsKpiStrip and TransactionsAnalyticsPanel", () => {
  it("renders KPI cards and fires uncategorized filter callback", () => {
    const onUncategorized = vi.fn();

    render(
      <PrivacyProvider>
        <TransactionsKpiStrip
          overview={overviewFixture}
          isLoading={false}
          isError={false}
          onFilterUncategorized={onUncategorized}
        />
      </PrivacyProvider>
    );

    expect(screen.getByText("30-day Outflow")).toBeVisible();
    expect(screen.getByText("30-day Inflow")).toBeVisible();
    expect(screen.getByText("15 expenses")).toBeVisible();
    expect(screen.getByText("Food & Dining")).toBeVisible();
    expect(screen.getByText(/Peak: Taj Dinner/)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /3 uncategorized/i }));
    expect(onUncategorized).toHaveBeenCalledTimes(1);
  });

  it("toggles analytics view to Top Categories and triggers category filter", () => {
    const onSelectCategory = vi.fn();

    render(
      <PrivacyProvider>
        <TransactionsAnalyticsPanel
          overview={overviewFixture}
          onSelectCategory={onSelectCategory}
        />
      </PrivacyProvider>
    );

    expect(screen.getByText("Inflow vs outflow cadence")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Top Categories" }));
    expect(screen.getByText("44.4%")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Food & Dining/i }));
    expect(onSelectCategory).toHaveBeenCalledWith("11111111-1111-4111-8111-111111111111");
  });
});
