import { afterEach, describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { DashboardService } from "../dashboard.service.js";

const NOW = new Date("2026-12-13T03:30:00.000Z"); // 2026-12-13 09:00 IST
const CARD_A_ID = "123e4567-e89b-42d3-a456-426614174001";
const CARD_B_ID = "123e4567-e89b-42d3-a456-426614174002";
const BANK_ID = "123e4567-e89b-42d3-a456-426614174003";
const BILL_A_ID = "223e4567-e89b-42d3-a456-426614174001";
const ASSET_INV_ID = "323e4567-e89b-42d3-a456-426614174001";
const ASSET_FD_ID = "323e4567-e89b-42d3-a456-426614174002";

type Overrides = Readonly<{
  accounts?: unknown;
  assets?: unknown;
  valuations?: unknown;
  recurringRules?: unknown;
  rollups?: unknown;
  dashboard?: unknown;
  financialProfiles?: unknown;
  bills?: unknown;
}>;

function createService(overrides: Overrides = {}): DashboardService {
  const collaborators = {
    accounts: overrides.accounts ?? { list: vi.fn().mockResolvedValue([]) },
    transactions: {
      findMany: vi.fn().mockResolvedValue({
        items: [],
        pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
      })
    },
    categories: { list: vi.fn().mockResolvedValue([]) },
    assets: overrides.assets ?? { list: vi.fn().mockResolvedValue([]) },
    valuations: overrides.valuations ?? { listByAsset: vi.fn().mockResolvedValue([]) },
    recurringRules: overrides.recurringRules ?? { list: vi.fn().mockResolvedValue([]) },
    rollups: overrides.rollups ?? { getOrCompute: vi.fn().mockResolvedValue(null) },
    dashboard:
      overrides.dashboard ??
      ({
        cashflowDaily: vi.fn().mockResolvedValue(new Map()),
        consumptionDaily: vi.fn().mockResolvedValue(new Map()),
        categoryTotals: vi.fn().mockResolvedValue([]),
        accountsBalanceMinorAsOf: vi.fn().mockResolvedValue(0),
        assetsValueMinorAsOf: vi.fn().mockResolvedValue(0),
        receivablesOutstandingMinorAsOf: vi.fn().mockResolvedValue(0),
        assetFundingInvestedByMonth: vi.fn().mockResolvedValue(new Map()),
        investedByMonth: vi.fn().mockResolvedValue(new Map()),
        categoryInvestedByMonth: vi.fn().mockResolvedValue(new Map()),
        accountSpendDaily: vi.fn().mockResolvedValue(new Map()),
        accountSpendMonthly: vi.fn().mockResolvedValue(new Map())
      } satisfies Record<string, unknown>),
    financialProfiles:
      overrides.financialProfiles ??
      ({ findEffectiveSalaryVersion: vi.fn().mockResolvedValue(null) } satisfies Record<
        string,
        unknown
      >),
    bills:
      overrides.bills ??
      ({
        findMany: vi.fn().mockResolvedValue({
          items: [],
          pageInfo: { nextCursor: null, hasMore: false, limit: 200 }
        })
      } satisfies Record<string, unknown>)
  };

  return new DashboardService(
    focusedTestDouble(collaborators.accounts),
    focusedTestDouble(collaborators.transactions),
    focusedTestDouble(collaborators.categories),
    focusedTestDouble(collaborators.assets),
    focusedTestDouble(collaborators.valuations),
    focusedTestDouble(collaborators.recurringRules),
    focusedTestDouble(collaborators.rollups),
    focusedTestDouble(collaborators.dashboard),
    focusedTestDouble(collaborators.financialProfiles),
    focusedTestDouble(collaborators.bills)
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("DashboardService redesigned endpoints", () => {
  it("computes salary pulse using configured net salary, investments, and remaining commitments", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const service = createService({
      financialProfiles: {
        findEffectiveSalaryVersion: vi.fn().mockResolvedValue({
          netMonthlySalaryMinor: 10_000_000 // ₹1,00,000
        })
      },
      rollups: {
        getOrCompute: vi
          .fn()
          .mockImplementation(async (_userId: string, month: string) =>
            month === "2026-12"
              ? { totalIncomeMinor: 10_000_000, totalConsumptionMinor: 4_000_000 }
              : { totalIncomeMinor: 10_000_000, totalConsumptionMinor: 5_000_000 }
          )
      },
      dashboard: {
        assetFundingInvestedByMonth: vi.fn().mockResolvedValue(
          new Map([
            ["2026-12", 2_500_000],
            ["2026-11", 2_000_000]
          ])
        ),
        categoryInvestedByMonth: vi.fn().mockResolvedValue(new Map())
      },
      recurringRules: {
        list: vi.fn().mockResolvedValue([
          {
            id: "r1",
            isPaused: false,
            rrule: "FREQ=MONTHLY;BYMONTHDAY=20",
            startAt: new Date("2026-01-20T05:00:00.000Z"),
            nextRunAt: new Date("2026-12-20T05:00:00.000Z"),
            template: { type: "expense", amountMinor: 500_000, description: "Broadband" }
          }
        ])
      },
      bills: {
        findMany: vi.fn().mockResolvedValue({
          items: [
            {
              id: BILL_A_ID,
              accountId: CARD_A_ID,
              amountDueMinor: 1_000_000,
              paidMinor: 400_000,
              remainingMinor: 600_000,
              dueDate: new Date("2026-12-22T05:00:00.000Z"),
              paymentStatus: "partial"
            }
          ],
          pageInfo: { nextCursor: null, hasMore: false, limit: 200 }
        })
      }
    });

    const pulse = await service.getSalaryPulse("u1", undefined);
    expect(pulse.period).toBe("2026-12");
    expect(pulse.salarySource).toBe("configured");
    expect(pulse.salaryMinor).toBe(10_000_000);
    expect(pulse.spentMinor).toBe(4_000_000);
    expect(pulse.investedMinor).toBe(2_500_000);
    expect(pulse.savedMinor).toBe(6_000_000);
    expect(pulse.leftOfSalaryMinor).toBe(3_500_000);
    expect(pulse.committedRemainingMinor).toBe(1_100_000);
    expect(pulse.freeToSpendMinor).toBe(2_400_000);
    expect(pulse.daysInMonth).toBe(31);
    expect(pulse.daysElapsed).toBe(13);
    expect(pulse.daysRemaining).toBe(18);
    expect(pulse.dailySafeSpendMinor).toBe(Math.floor(2_400_000 / 18));
    expect(pulse.savingsRatePct).toBeCloseTo(60);
    expect(pulse.investedRatePct).toBeCloseTo(25);
    expect(pulse.spentRatePct).toBeCloseTo(40);
    expect(pulse.deltas.spentDeltaPct).toBeCloseTo(-20);
    expect(pulse.deltas.investedDeltaPct).toBeCloseTo(25);
    expect(pulse.deltas.savedDeltaPct).toBeCloseTo(20);
  });

  it("falls back to actual income when no salary version is configured", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const service = createService({
      rollups: {
        getOrCompute: vi.fn().mockResolvedValue({
          totalIncomeMinor: 8_000_000,
          totalConsumptionMinor: 2_000_000
        })
      }
    });

    const pulse = await service.getSalaryPulse("u1", "2026-12");
    expect(pulse.salarySource).toBe("actual_income");
    expect(pulse.salaryMinor).toBe(8_000_000);
    expect(pulse.leftOfSalaryMinor).toBe(6_000_000);
  });

  it("returns per-card overview sorted by current month spend with unpaid bills and 6M trend", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const service = createService({
      accounts: {
        list: vi.fn().mockResolvedValue([
          {
            id: BANK_ID,
            name: "HDFC Savings",
            type: "bank",
            balanceMinor: 5_000_000
          },
          {
            id: CARD_A_ID,
            name: "HDFC Regalia",
            type: "credit_card",
            balanceMinor: -1_200_000,
            creditCardConfig: { statementDay: 15, dueDay: 5, nextStatementAt: NOW }
          },
          {
            id: CARD_B_ID,
            name: "ICICI Amazon Pay",
            type: "credit_card",
            balanceMinor: -400_000
          }
        ])
      },
      bills: {
        findMany: vi.fn().mockResolvedValue({
          items: [
            {
              id: BILL_A_ID,
              accountId: CARD_A_ID,
              amountDueMinor: 1_500_000,
              paidMinor: 500_000,
              remainingMinor: 1_000_000,
              dueDate: new Date("2026-12-25T00:00:00.000Z"),
              paymentStatus: "partial"
            }
          ],
          pageInfo: { nextCursor: null, hasMore: false, limit: 200 }
        })
      },
      dashboard: {
        accountSpendDaily: vi.fn().mockResolvedValue(
          new Map([
            [CARD_A_ID, new Map([["2026-12-05", { amountMinor: 800_000, txnCount: 3 }]])],
            [CARD_B_ID, new Map([["2026-12-07", { amountMinor: 200_000, txnCount: 1 }]])]
          ])
        ),
        accountSpendMonthly: vi.fn().mockResolvedValue(
          new Map([
            [
              CARD_A_ID,
              new Map([
                ["2026-12", 800_000],
                ["2026-11", 400_000]
              ])
            ],
            [CARD_B_ID, new Map([["2026-12", 200_000]])]
          ])
        )
      }
    });

    const overview = await service.getCardsOverview("u1", "2026-12");
    expect(overview.totalCardSpendMinor).toBe(1_000_000);
    expect(overview.totalUnpaidBillsMinor).toBe(1_000_000);
    expect(overview.trendMonths).toHaveLength(6);
    expect(overview.cards).toHaveLength(2);
    expect(overview.cards[0]?.accountId).toBe(CARD_A_ID);
    expect(overview.cards[0]?.deltaPct).toBeCloseTo(100);
    expect(overview.cards[0]?.txnCount).toBe(3);
    expect(overview.cards[0]?.latestBill?.remainingMinor).toBe(1_000_000);
    expect(overview.cards[1]?.accountId).toBe(CARD_B_ID);
    expect(overview.cards[1]?.latestBill).toBeNull();
  });

  it("computes cumulative monthly pace against previous month and stops current line at today", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const service = createService({
      dashboard: {
        consumptionDaily: vi
          .fn()
          .mockResolvedValueOnce(
            new Map([
              ["2026-12-01", { expenseMinor: 100_000 }],
              ["2026-12-10", { expenseMinor: 200_000 }]
            ])
          )
          .mockResolvedValueOnce(
            new Map([
              ["2026-11-01", { expenseMinor: 150_000 }],
              ["2026-11-10", { expenseMinor: 100_000 }],
              ["2026-11-25", { expenseMinor: 300_000 }]
            ])
          )
      }
    });

    const pace = await service.getMonthlyPace("u1", "2026-12");
    expect(pace.period).toBe("2026-12");
    expect(pace.previousPeriod).toBe("2026-11");
    expect(pace.daysElapsed).toBe(13);
    expect(pace.currentTotalMinor).toBe(300_000);
    expect(pace.previousSamePointMinor).toBe(250_000);
    expect(pace.previousTotalMinor).toBe(550_000);
    expect(pace.paceDeltaPct).toBeCloseTo(20);
    expect(pace.points[12]?.cumulativeMinor).toBe(300_000);
    expect(pace.points[13]?.cumulativeMinor).toBeNull();
    expect(pace.points[29]?.previousCumulativeMinor).toBe(550_000);
  });

  it("computes 6-month investment pulse and portfolio allocation", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);

    const service = createService({
      dashboard: {
        investedByMonth: vi.fn().mockResolvedValue(
          new Map([
            ["2026-11", 1_500_000],
            ["2026-12", 2_500_000]
          ])
        )
      },
      assets: {
        list: vi.fn().mockResolvedValue([
          { id: ASSET_INV_ID, name: "Nifty 50", kind: "investment" },
          { id: ASSET_FD_ID, name: "HDFC FD", kind: "fixed_deposit" }
        ])
      },
      valuations: {
        listByAsset: vi.fn().mockImplementation(async (_u: string, assetId: string) =>
          assetId === ASSET_INV_ID
            ? [
                { valuedAt: NOW, valueMinor: 6_000_000 },
                { valuedAt: new Date("2026-01-01T00:00:00.000Z"), valueMinor: 5_000_000 }
              ]
            : [{ valuedAt: NOW, valueMinor: 4_000_000 }]
        )
      }
    });

    const pulse = await service.getInvestmentPulse("u1", "2026-12");
    expect(pulse.investedThisMonthMinor).toBe(2_500_000);
    expect(pulse.totalPortfolioMinor).toBe(10_000_000);
    expect(pulse.totalReturnPct).toBeCloseTo((1_000_000 / 9_000_000) * 100);
    expect(pulse.monthly).toHaveLength(6);
    expect(pulse.allocation).toHaveLength(2);
    expect(pulse.allocation[0]?.kind).toBe("investment");
    expect(pulse.allocation[0]?.pct).toBeCloseTo(60);
    expect(pulse.allocation[1]?.kind).toBe("fixed_deposit");
    expect(pulse.allocation[1]?.pct).toBeCloseTo(40);
  });
});
