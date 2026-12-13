import { RecurringOverviewSchema } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getRecurringOverview } from "./get-recurring-overview";

const mocks = vi.hoisted(() => ({ GET: vi.fn(), debug: vi.fn() }));
vi.mock("@/lib/api/server", () => ({
  getServerApiClient: async () => ({ GET: mocks.GET })
}));
vi.mock("@/lib/debug", () => ({ debug: { api: mocks.debug } }));

describe("getRecurringOverview", () => {
  beforeEach(() => {
    mocks.GET.mockReset();
    mocks.debug.mockReset();
  });

  it("loads and validates consolidated recurring overview and fails closed on invalid payloads", async () => {
    const overview = RecurringOverviewSchema.parse({
      summary: {
        monthlyCommitmentMinor: 0,
        annualizedCostMinor: 0,
        annualizedIncomeMinor: 0,
        dueNext7dCount: 0,
        dueNext7dExpenseMinor: 0,
        dueNext7dIncomeMinor: 0,
        detectedStreamsCount: 0,
        pendingReconciliationsCount: 0
      },
      stats: {
        forecastDays: 30,
        totalRules: 0,
        activeRules: 0,
        pausedRules: 0,
        upcomingTransactionCount: 0,
        upcomingExpenseMinor: 0,
        upcomingIncomeMinor: 0,
        upcomingNetMinor: 0,
        topSpendingCategory: null,
        twelveMonthForecast: {
          forecastMonths: 12,
          transactionCount: 0,
          expenseMinor: 0,
          incomeMinor: 0,
          netMinor: 0,
          monthlyExpenseAverageMinor: 0,
          ruleProjections: []
        }
      },
      rules: [],
      reconciliations: [],
      detectedStreams: { items: [], nextCursor: null },
      accounts: [],
      categories: [],
      upcoming: [],
      cadenceMix: [],
      categoryMix: []
    });

    mocks.GET.mockResolvedValueOnce({ data: overview }).mockResolvedValueOnce({ data: { bad: 1 } });

    await expect(getRecurringOverview()).resolves.toEqual(overview);
    await expect(getRecurringOverview()).resolves.toBeNull();
    expect(mocks.GET).toHaveBeenCalledWith("/v1/recurring/overview");
    expect(mocks.debug).toHaveBeenCalled();
  });
});
