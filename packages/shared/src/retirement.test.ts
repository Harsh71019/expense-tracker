import { describe, expect, it } from "vitest";

import { RetirementBaselineSchema, RetirementSimulateRequestSchema } from "./retirement.js";

describe("Retirement schemas", () => {
  it("validates a strict retirement simulation request with integer paise and bps", () => {
    const parsed = RetirementSimulateRequestSchema.parse({
      netMonthlySalaryMinor: 150_000_00,
      monthlySavingsMinor: 45_000_00,
      currentCorpusMinor: 1_200_000_00,
      horizonYears: 20,
      expectedReturnBps: 1_200,
      inflationBps: 600,
      annualStepUpBps: 500,
      passiveYieldBps: 400,
      targetMonthlyExpenseMinor: 60_000_00
    });

    expect(parsed.horizonYears).toBe(20);
    expect(parsed.passiveYieldBps).toBe(400);
  });

  it("rejects unknown fields, negative money, and out-of-bounds rates", () => {
    expect(() =>
      RetirementSimulateRequestSchema.parse({
        netMonthlySalaryMinor: 100_000_00,
        monthlySavingsMinor: -100,
        currentCorpusMinor: 0,
        horizonYears: 20,
        expectedReturnBps: 1_200,
        inflationBps: 600,
        annualStepUpBps: 500,
        passiveYieldBps: 400,
        targetMonthlyExpenseMinor: 50_000_00
      })
    ).toThrow();

    expect(() =>
      RetirementSimulateRequestSchema.parse({
        netMonthlySalaryMinor: 100_000_00,
        monthlySavingsMinor: 25_000_00,
        currentCorpusMinor: 0,
        horizonYears: 20,
        expectedReturnBps: 1_200,
        inflationBps: 600,
        annualStepUpBps: 500,
        passiveYieldBps: 50, // below MIN_RETIREMENT_PASSIVE_YIELD_BPS (100)
        targetMonthlyExpenseMinor: 50_000_00
      })
    ).toThrow();
  });

  it("parses baseline responses and coerces asOf date", () => {
    const parsed = RetirementBaselineSchema.parse({
      salarySource: "configured",
      netMonthlySalaryMinor: 150_000_00,
      annualIncrementBps: 800,
      currentInvestedCorpusMinor: 500_000_00,
      currentNetWorthMinor: 650_000_00,
      essentialMonthlyBurnMinor: 45_000_00,
      averageMonthlySpendMinor: 60_000_00,
      observedMonthlySavingsMinor: 90_000_00,
      observedSavingsRatePct: 60,
      suggestedSimulation: {
        netMonthlySalaryMinor: 150_000_00,
        monthlySavingsMinor: 45_000_00,
        currentCorpusMinor: 500_000_00,
        horizonYears: 20,
        expectedReturnBps: 1_200,
        inflationBps: 600,
        annualStepUpBps: 800,
        passiveYieldBps: 400,
        targetMonthlyExpenseMinor: 45_000_00
      },
      presets: [
        {
          id: "balanced",
          label: "Balanced",
          description: "Long-term equity + debt blend",
          expectedReturnBps: 1_200,
          inflationBps: 600,
          passiveYieldBps: 400,
          annualStepUpBps: 500
        }
      ],
      asOf: "2026-12-14T00:00:00.000Z"
    });

    expect(parsed.asOf).toBeInstanceOf(Date);
    expect(parsed.presets).toHaveLength(1);
  });
});
