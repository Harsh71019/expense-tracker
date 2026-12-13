import { LifetimeStatsSchema } from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import type {
  LifetimeBiggestExpenseRow,
  LifetimeMonthlyCategoryRow,
  LifetimeSpanRow
} from "../dashboard.repository.js";
import { DashboardService } from "../dashboard.service.js";

const CAT_SALARY = "123e4567-e89b-42d3-a456-426614174010";
const CAT_FREELANCE = "123e4567-e89b-42d3-a456-426614174011";
const CAT_DIVIDENDS = "123e4567-e89b-42d3-a456-426614174012";
const CAT_INVESTMENT = "123e4567-e89b-42d3-a456-426614174013";
const CAT_DINING = "123e4567-e89b-42d3-a456-426614174014";
const CAT_COFFEE = "123e4567-e89b-42d3-a456-426614174015";
const CAT_REFUND_PARENT = "123e4567-e89b-42d3-a456-426614174016";
const CAT_REFUND_CHILD = "123e4567-e89b-42d3-a456-426614174017";

function createLifetimeService(input: {
  span: LifetimeSpanRow;
  rows: LifetimeMonthlyCategoryRow[];
  biggestExpense: LifetimeBiggestExpenseRow | null;
  categories: Array<{
    id: string;
    name: string;
    kind: "income" | "expense";
    parentId?: string;
    color?: string;
  }>;
  netWorth?: { accounts: number; assets: number; receivables: number };
}): DashboardService {
  const nw = input.netWorth ?? { accounts: 0, assets: 0, receivables: 0 };
  return new DashboardService(
    focusedTestDouble({ list: vi.fn().mockResolvedValue([]) }),
    focusedTestDouble({}),
    focusedTestDouble({ list: vi.fn().mockResolvedValue(input.categories) }),
    focusedTestDouble({}),
    focusedTestDouble({}),
    focusedTestDouble({}),
    focusedTestDouble({}),
    focusedTestDouble({
      lifetimeSpan: vi.fn().mockResolvedValue(input.span),
      lifetimeMonthlyByCategory: vi.fn().mockResolvedValue(input.rows),
      lifetimeBiggestExpense: vi.fn().mockResolvedValue(input.biggestExpense),
      accountsBalanceMinorAsOf: vi.fn().mockResolvedValue(nw.accounts),
      assetsValueMinorAsOf: vi.fn().mockResolvedValue(nw.assets),
      receivablesOutstandingMinorAsOf: vi.fn().mockResolvedValue(nw.receivables)
    }),
    focusedTestDouble({}),
    focusedTestDouble({})
  );
}

describe("DashboardService.getLifetimeStats", () => {
  it("aggregates lifetime earnings, salary progression, freelance, investments, and records", async () => {
    const service = createLifetimeService({
      span: {
        firstTxnAt: new Date("2021-01-10T06:00:00.000Z"),
        lastTxnAt: new Date("2022-06-28T06:00:00.000Z"),
        totalTransactions: 15,
        activeMonths: 4,
        activeYears: 2
      },
      categories: [
        { id: CAT_SALARY, name: "Salary Monthly", kind: "income" },
        { id: CAT_FREELANCE, name: "Freelance / Business Income", kind: "income" },
        { id: CAT_DIVIDENDS, name: "Investment Returns / Dividends", kind: "income" },
        { id: CAT_INVESTMENT, name: "Investment", kind: "expense" },
        { id: CAT_DINING, name: "Dining out", kind: "expense", color: "#ef4444" },
        { id: CAT_COFFEE, name: "Coffee", kind: "expense", parentId: CAT_DINING },
        { id: CAT_REFUND_PARENT, name: "Refunds & Reimbursements", kind: "income" },
        {
          id: CAT_REFUND_CHILD,
          name: "Friend Split",
          kind: "income",
          parentId: CAT_REFUND_PARENT
        }
      ],
      rows: [
        // 2021 salary: 2 months @ ₹50,000
        {
          month: "2021-01",
          categoryId: CAT_SALARY,
          type: "income",
          isAssetFunding: false,
          amountMinor: 5_000_000,
          maxAmountMinor: 5_000_000,
          txnCount: 1,
          firstAt: new Date("2021-01-31T06:00:00.000Z"),
          lastAt: new Date("2021-01-31T06:00:00.000Z")
        },
        {
          month: "2021-02",
          categoryId: CAT_SALARY,
          type: "income",
          isAssetFunding: false,
          amountMinor: 5_000_000,
          maxAmountMinor: 5_000_000,
          txnCount: 1,
          firstAt: new Date("2021-02-28T06:00:00.000Z"),
          lastAt: new Date("2021-02-28T06:00:00.000Z")
        },
        // 2021 freelance: 2 payouts totaling ₹60,000, largest ₹40,000
        {
          month: "2021-02",
          categoryId: CAT_FREELANCE,
          type: "income",
          isAssetFunding: false,
          amountMinor: 6_000_000,
          maxAmountMinor: 4_000_000,
          txnCount: 2,
          firstAt: new Date("2021-02-05T06:00:00.000Z"),
          lastAt: new Date("2021-02-20T06:00:00.000Z")
        },
        // 2022 salary: 1 month @ ₹1,00,000 (2x growth)
        {
          month: "2022-06",
          categoryId: CAT_SALARY,
          type: "income",
          isAssetFunding: false,
          amountMinor: 10_000_000,
          maxAmountMinor: 10_000_000,
          txnCount: 1,
          firstAt: new Date("2022-06-30T06:00:00.000Z"),
          lastAt: new Date("2022-06-30T06:00:00.000Z")
        },
        // Passive dividends + child refund
        {
          month: "2022-06",
          categoryId: CAT_DIVIDENDS,
          type: "income",
          isAssetFunding: false,
          amountMinor: 500_000,
          maxAmountMinor: 500_000,
          txnCount: 1,
          firstAt: new Date("2022-06-15T06:00:00.000Z"),
          lastAt: new Date("2022-06-15T06:00:00.000Z")
        },
        {
          month: "2022-06",
          categoryId: CAT_REFUND_CHILD,
          type: "income",
          isAssetFunding: false,
          amountMinor: 200_000,
          maxAmountMinor: 200_000,
          txnCount: 1,
          firstAt: new Date("2022-06-10T06:00:00.000Z"),
          lastAt: new Date("2022-06-10T06:00:00.000Z")
        },
        // Investment category outflow (counts as invested, NOT spent)
        {
          month: "2022-06",
          categoryId: CAT_INVESTMENT,
          type: "expense",
          isAssetFunding: false,
          amountMinor: 3_000_000,
          maxAmountMinor: 3_000_000,
          txnCount: 2,
          firstAt: new Date("2022-06-05T06:00:00.000Z"),
          lastAt: new Date("2022-06-20T06:00:00.000Z")
        },
        // Consumption spend on child category Coffee (rolls up into Dining out)
        {
          month: "2021-01",
          categoryId: CAT_COFFEE,
          type: "expense",
          isAssetFunding: false,
          amountMinor: 1_200_000,
          maxAmountMinor: 400_000,
          txnCount: 6,
          firstAt: new Date("2021-01-10T06:00:00.000Z"),
          lastAt: new Date("2021-01-25T06:00:00.000Z")
        }
      ],
      biggestExpense: {
        description: "Team dinner",
        categoryId: CAT_COFFEE,
        amountMinor: 400_000,
        occurredAt: new Date("2021-01-25T06:00:00.000Z")
      },
      netWorth: { accounts: 2_000_000, assets: 5_000_000, receivables: 500_000 }
    });

    const result = await service.getLifetimeStats("user-1");

    expect(LifetimeStatsSchema.safeParse(result).success).toBe(true);
    expect(result.totals.earnedMinor).toBe(26_700_000);
    expect(result.totals.salaryMinor).toBe(20_000_000);
    expect(result.totals.freelanceMinor).toBe(6_000_000);
    expect(result.totals.passiveMinor).toBe(500_000);
    expect(result.totals.investedMinor).toBe(3_000_000);
    expect(result.totals.spentMinor).toBe(1_200_000);
    expect(result.totals.savedMinor).toBe(25_500_000);
    expect(result.totals.currentNetWorthMinor).toBe(7_500_000);

    // Salary progression: ₹50k/mo -> ₹1L/mo = 2x growth
    expect(result.salaryProgression.firstYearAvgMonthlyMinor).toBe(5_000_000);
    expect(result.salaryProgression.latestYearAvgMonthlyMinor).toBe(10_000_000);
    expect(result.salaryProgression.growthMultiple).toBe(2);
    expect(result.salaryProgression.peakMonth).toEqual({
      month: "2022-06",
      amountMinor: 10_000_000
    });
    expect(result.salaryProgression.yearly).toHaveLength(2);
    expect(result.salaryProgression.yearly[1]?.yoyGrowthPct).toBeCloseTo(100, 1);

    // Freelance spotlight
    expect(result.freelance.totalMinor).toBe(6_000_000);
    expect(result.freelance.paymentCount).toBe(2);
    expect(result.freelance.avgPaymentMinor).toBe(3_000_000);
    expect(result.freelance.largestPaymentMinor).toBe(4_000_000);

    // Top categories roll up child Coffee into Dining out and exclude Investment
    expect(result.topCategories).toHaveLength(1);
    expect(result.topCategories[0]?.name).toBe("Dining out");
    expect(result.topCategories[0]?.txnCount).toBe(6);

    // Records
    expect(result.records.bestEarningYear).toEqual({ year: 2021, amountMinor: 16_000_000 });
    expect(result.records.biggestSingleExpense?.categoryName).toBe("Dining out");
  });

  it("handles empty transaction history cleanly without NaN or division by zero", async () => {
    const service = createLifetimeService({
      span: {
        firstTxnAt: null,
        lastTxnAt: null,
        totalTransactions: 0,
        activeMonths: 0,
        activeYears: 0
      },
      categories: [],
      rows: [],
      biggestExpense: null
    });

    const result = await service.getLifetimeStats("user-empty");

    expect(LifetimeStatsSchema.safeParse(result).success).toBe(true);
    expect(result.totals.earnedMinor).toBe(0);
    expect(result.totals.savingsRatePct).toBeNull();
    expect(result.totals.investedRatePct).toBeNull();
    expect(result.salaryProgression.growthMultiple).toBeNull();
    expect(result.freelance.shareOfEarnedPct).toBeNull();
    expect(result.records.bestEarningYear).toBeNull();
    expect(result.records.biggestSingleExpense).toBeNull();
  });
});
