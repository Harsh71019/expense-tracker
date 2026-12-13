import { describe, expect, it } from "vitest";

import { RETIREMENT_FORMULA_VERSION, simulateRetirement } from "../retirement-math.js";

describe("simulateRetirement", () => {
  it("matches exact arithmetic with zero return, zero inflation, and zero step-up", () => {
    const result = simulateRetirement({
      netMonthlySalaryMinor: 100_000_00,
      monthlySavingsMinor: 25_000_00,
      currentCorpusMinor: 500_000_00,
      horizonYears: 10,
      expectedReturnBps: 0,
      inflationBps: 0,
      annualStepUpBps: 0,
      passiveYieldBps: 400,
      targetMonthlyExpenseMinor: 40_000_00
    });

    expect(result.formulaVersion).toBe(RETIREMENT_FORMULA_VERSION);
    expect(result.summary.totalContributedMinor).toBe(25_000_00 * 120);
    expect(result.summary.finalCorpusNominalMinor).toBe(500_000_00 + 25_000_00 * 120);
    expect(result.summary.finalCorpusRealMinor).toBe(result.summary.finalCorpusNominalMinor);
    expect(result.summary.totalReturnsMinor).toBe(0);
    // ₹35,00,000 × 4% / 12 = ₹11,666.67/month
    expect(result.summary.monthlyPassiveIncomeNominalMinor).toBe(1_166_667);
    expect(result.summary.savingsRateOfSalaryPct).toBe(25);
    expect(result.summary.yearsToFinancialIndependence).toBeNull();
    expect(result.summary.canRetireWithinHorizon).toBe(false);
    expect(result.yearlySeries).toHaveLength(10);
  });

  it("models monthly compounding, step-up savings, inflation deflation, and FI year accurately", () => {
    const result = simulateRetirement({
      netMonthlySalaryMinor: 200_000_00, // ₹2L/mo
      monthlySavingsMinor: 80_000_00, // ₹80k/mo (40%)
      currentCorpusMinor: 1_000_000_00, // ₹10L
      horizonYears: 20,
      expectedReturnBps: 1_200, // 12% nominal
      inflationBps: 600, // 6% inflation
      annualStepUpBps: 500, // 5% annual step-up
      passiveYieldBps: 400, // 4% SWR
      targetMonthlyExpenseMinor: 60_000_00 // ₹60k/mo today
    });

    const year1 = result.yearlySeries[0];
    const year2 = result.yearlySeries[1];
    expect(year1?.monthlySavingsMinor).toBe(80_000_00);
    expect(year2?.monthlySavingsMinor).toBe(84_000_00); // 5% step-up in year 2
    expect(result.summary.finalCorpusNominalMinor).toBeGreaterThan(
      result.summary.startingCorpusMinor + result.summary.totalContributedMinor
    );
    expect(result.summary.finalCorpusRealMinor).toBeLessThan(
      result.summary.finalCorpusNominalMinor
    );
    expect(result.summary.yearsToFinancialIndependence).not.toBeNull();
    expect(result.summary.canRetireWithinHorizon).toBe(true);
    expect(result.summary.costOfWaitingThreeYearsCorpusDiffMinor).toBeGreaterThan(0);

    // Savings rate comparison matrix is strictly monotonic
    expect(result.savingsRateMatrix.map((row) => row.savingsRatePct)).toEqual([
      10, 20, 30, 40, 50, 60
    ]);
    for (let i = 1; i < result.savingsRateMatrix.length; i++) {
      const prev = result.savingsRateMatrix[i - 1];
      const curr = result.savingsRateMatrix[i];
      expect(curr?.finalCorpusNominalMinor ?? 0).toBeGreaterThan(
        prev?.finalCorpusNominalMinor ?? 0
      );
      expect(curr?.monthlyPassiveIncomeRealMinor ?? 0).toBeGreaterThan(
        prev?.monthlyPassiveIncomeRealMinor ?? 0
      );
    }
  });

  it("reports year 0 FI when starting corpus already covers target monthly expense", () => {
    const result = simulateRetirement({
      netMonthlySalaryMinor: 100_000_00,
      monthlySavingsMinor: 10_000_00,
      currentCorpusMinor: 20_000_000_00, // ₹2 Cr -> at 6% yield = ₹1L/mo
      horizonYears: 5,
      expectedReturnBps: 1_000,
      inflationBps: 500,
      annualStepUpBps: 0,
      passiveYieldBps: 600,
      targetMonthlyExpenseMinor: 80_000_00
    });

    expect(result.summary.yearsToFinancialIndependence).toBe(0);
    expect(result.summary.canRetireWithinHorizon).toBe(true);
  });

  it("computes milestone unlock months, calendar years, purchasing power tiers, and custom wishlist items", () => {
    const result = simulateRetirement(
      {
        netMonthlySalaryMinor: 150_000_00,
        monthlySavingsMinor: 50_000_00, // ₹50k/mo
        currentCorpusMinor: 100_000_00, // ₹1L starting
        horizonYears: 15,
        expectedReturnBps: 1_200,
        inflationBps: 600,
        annualStepUpBps: 500,
        passiveYieldBps: 400,
        targetMonthlyExpenseMinor: 50_000_00,
        customMilestones: [
          {
            id: "my-rtx-pc",
            name: "Dream RTX PC",
            category: "tech",
            priceMinor: 25_000_000 // ₹2.5L
          }
        ]
      },
      new Date("2026-12-14T00:00:00.000Z")
    );

    const laptop = result.milestones.find((m) => m.id === "tech-laptop");
    expect(laptop?.unlockedNow).toBe(true);
    expect(laptop?.unlockMonths).toBe(0);
    expect(laptop?.unlockCalendarMonth).toBe("2026-12");

    const customPc = result.milestones.find((m) => m.id === "my-rtx-pc");
    expect(customPc?.isCustom).toBe(true);
    expect(customPc?.unlockedNow).toBe(false);
    expect(customPc?.unlockMonths).toBeGreaterThanOrEqual(3);
    expect(customPc?.unlockMonths).toBeLessThanOrEqual(5);
    expect(customPc?.unlockCalendarYear).toBe(2027);

    const suv = result.milestones.find((m) => m.id === "vehicle-suv");
    expect(suv?.unlockMonths).not.toBeNull();

    const home = result.milestones.find((m) => m.id === "home-2bhk");
    expect(home?.affordableAtHorizon).toBe(true);

    const techTier = result.purchasingPowerSummary.find((t) => t.category === "tech");
    const vehicleTier = result.purchasingPowerSummary.find((t) => t.category === "vehicle");
    const homeTier = result.purchasingPowerSummary.find((t) => t.category === "home");
    expect(techTier?.bestNow).toBe("Console / Creator Laptop");
    expect(techTier?.bestInThreeYears).toBe("4K RTX 5090 + OLED Battlestation");
    expect(vehicleTier?.bestInFiveYears).toBeTruthy();
    expect(homeTier?.bestAtHorizon).toBeTruthy();
  });

  it("returns an empty savingsRateMatrix when salary is zero", () => {
    const result = simulateRetirement({
      netMonthlySalaryMinor: 0,
      monthlySavingsMinor: 20_000_00,
      currentCorpusMinor: 100_000_00,
      horizonYears: 5,
      expectedReturnBps: 1_000,
      inflationBps: 500,
      annualStepUpBps: 0,
      passiveYieldBps: 400,
      targetMonthlyExpenseMinor: 30_000_00
    });

    expect(result.summary.savingsRateOfSalaryPct).toBeNull();
    expect(result.savingsRateMatrix).toEqual([]);
  });

  it("throws RangeError when compounded values exceed safe-integer paise", () => {
    expect(() =>
      simulateRetirement({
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
    ).toThrow(RangeError);
  });
});
