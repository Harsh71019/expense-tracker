import { describe, expect, it, vi } from "vitest";

import { MoneyOutOfRangeError } from "../../common/errors/money-out-of-range.error.js";
import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { RetirementService } from "../retirement.service.js";

const NOW = new Date("2026-12-14T06:00:00.000Z");

describe("RetirementService", () => {
  it("builds baseline from configured salary, investable assets, and essential burn", async () => {
    const service = new RetirementService(
      focusedTestDouble({
        findProfile: vi.fn().mockResolvedValue({ expectedAnnualIncrementBps: 900 }),
        findEffectiveSalaryVersion: vi.fn().mockResolvedValue({ netMonthlySalaryMinor: 150_000_00 })
      }),
      focusedTestDouble({
        get: vi.fn().mockResolvedValue({
          netWorthMinor: 2_500_000_00,
          accounts: [{ accountId: "a1", name: "Bank", balanceMinor: 400_000_00 }],
          assets: [
            {
              assetId: "as1",
              name: "Index Fund",
              kind: "investment",
              valueMinor: 1_800_000_00,
              valuedAt: NOW
            },
            {
              assetId: "as2",
              name: "FD",
              kind: "fixed_deposit",
              valueMinor: 300_000_00,
              valuedAt: NOW
            },
            {
              assetId: "as3",
              name: "Car Loan",
              kind: "loan_liability",
              valueMinor: -200_000_00,
              valuedAt: NOW
            }
          ],
          receivables: []
        })
      }),
      focusedTestDouble({
        getEssentialBurn: vi.fn().mockResolvedValue({ averageMonthlyEssentialMinor: 55_000_00 })
      }),
      focusedTestDouble({
        getOrCompute: vi.fn().mockResolvedValue({
          totalIncomeMinor: 140_000_00,
          totalConsumptionMinor: 75_000_00
        })
      })
    );

    const baseline = await service.getBaseline("user-1", NOW);

    expect(baseline.salarySource).toBe("configured");
    expect(baseline.netMonthlySalaryMinor).toBe(150_000_00);
    expect(baseline.annualIncrementBps).toBe(900);
    expect(baseline.currentInvestedCorpusMinor).toBe(2_100_000_00);
    expect(baseline.currentNetWorthMinor).toBe(2_500_000_00);
    expect(baseline.essentialMonthlyBurnMinor).toBe(55_000_00);
    expect(baseline.averageMonthlySpendMinor).toBe(75_000_00);
    expect(baseline.observedMonthlySavingsMinor).toBe(75_000_00);
    expect(baseline.observedSavingsRatePct).toBe(50);
    expect(baseline.suggestedSimulation.monthlySavingsMinor).toBe(75_000_00);
    expect(baseline.suggestedSimulation.targetMonthlyExpenseMinor).toBe(55_000_00);
    expect(baseline.presets.length).toBeGreaterThanOrEqual(3);
  });

  it("falls back to actual rollup income when no salary version is configured", async () => {
    const service = new RetirementService(
      focusedTestDouble({
        findProfile: vi.fn().mockResolvedValue(null),
        findEffectiveSalaryVersion: vi.fn().mockResolvedValue(null)
      }),
      focusedTestDouble({
        get: vi.fn().mockResolvedValue({
          netWorthMinor: 0,
          accounts: [],
          assets: [],
          receivables: []
        })
      }),
      focusedTestDouble({
        getEssentialBurn: vi.fn().mockResolvedValue({ averageMonthlyEssentialMinor: null })
      }),
      focusedTestDouble({
        getOrCompute: vi.fn().mockResolvedValue({
          totalIncomeMinor: 90_000_00,
          totalConsumptionMinor: 50_000_00
        })
      })
    );

    const baseline = await service.getBaseline("user-2", NOW);

    expect(baseline.salarySource).toBe("actual_income");
    expect(baseline.netMonthlySalaryMinor).toBe(90_000_00);
    expect(baseline.observedMonthlySavingsMinor).toBe(40_000_00);
    expect(baseline.suggestedSimulation.targetMonthlyExpenseMinor).toBe(50_000_00);
  });

  it("maps arithmetic overflow to MoneyOutOfRangeError", () => {
    const service = new RetirementService(
      focusedTestDouble({}),
      focusedTestDouble({}),
      focusedTestDouble({}),
      focusedTestDouble({})
    );

    expect(() =>
      service.simulate({
        netMonthlySalaryMinor: Number.MAX_SAFE_INTEGER,
        monthlySavingsMinor: Number.MAX_SAFE_INTEGER,
        currentCorpusMinor: Number.MAX_SAFE_INTEGER,
        horizonYears: 50,
        expectedReturnBps: 3_000,
        inflationBps: 0,
        annualStepUpBps: 3_000,
        passiveYieldBps: 400,
        targetMonthlyExpenseMinor: 100_000_00
      })
    ).toThrow(MoneyOutOfRangeError);
  });
});
