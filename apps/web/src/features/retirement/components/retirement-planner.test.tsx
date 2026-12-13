import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RetirementBaseline, RetirementSimulateResponse } from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { RetirementPlanner } from "./retirement-planner";

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="recharts-container">{children}</div>
    )
  };
});

const BASELINE: RetirementBaseline = {
  salarySource: "configured",
  netMonthlySalaryMinor: 150_000_00,
  annualIncrementBps: 800,
  currentInvestedCorpusMinor: 1_000_000_00,
  currentNetWorthMinor: 1_250_000_00,
  essentialMonthlyBurnMinor: 45_000_00,
  averageMonthlySpendMinor: 60_000_00,
  observedMonthlySavingsMinor: 90_000_00,
  observedSavingsRatePct: 60,
  suggestedSimulation: {
    netMonthlySalaryMinor: 150_000_00,
    monthlySavingsMinor: 45_000_00,
    currentCorpusMinor: 1_000_000_00,
    horizonYears: 20,
    expectedReturnBps: 1_200,
    inflationBps: 600,
    annualStepUpBps: 800,
    passiveYieldBps: 400,
    targetMonthlyExpenseMinor: 45_000_00
  },
  presets: [
    {
      id: "conservative",
      label: "Conservative",
      description: "Debt-heavy",
      expectedReturnBps: 850,
      inflationBps: 600,
      passiveYieldBps: 500,
      annualStepUpBps: 500
    },
    {
      id: "balanced",
      label: "Balanced",
      description: "Hybrid",
      expectedReturnBps: 1_200,
      inflationBps: 600,
      passiveYieldBps: 400,
      annualStepUpBps: 500
    }
  ],
  asOf: new Date("2026-12-14T00:00:00.000Z")
};

const SIMULATION: RetirementSimulateResponse = {
  input: BASELINE.suggestedSimulation,
  summary: {
    savingsRateOfSalaryPct: 30,
    firstYearSavingsMinor: 540_000_00,
    totalContributedMinor: 24_711_450_00,
    startingCorpusMinor: 1_000_000_00,
    totalReturnsMinor: 42_000_000_00,
    finalCorpusNominalMinor: 67_711_450_00,
    finalCorpusRealMinor: 21_113_000_00,
    monthlyPassiveIncomeNominalMinor: 225_705_00,
    monthlyPassiveIncomeRealMinor: 70_376_00,
    annualPassiveIncomeNominalMinor: 2_708_458_00,
    annualPassiveIncomeRealMinor: 844_520_00,
    targetMonthlyExpenseNominalAtHorizonMinor: 144_321_00,
    requiredCorpusForExpenseNominalMinor: 43_296_300_00,
    requiredCorpusForExpenseRealMinor: 13_500_000_00,
    expenseCoveragePct: 156.39,
    yearsToFinancialIndependence: 16,
    canRetireWithinHorizon: true,
    costOfWaitingThreeYearsCorpusDiffMinor: 12_000_000_00
  },
  yearlySeries: [
    {
      year: 1,
      monthlySavingsMinor: 45_000_00,
      annualSavingsMinor: 540_000_00,
      cumulativeContributedMinor: 1_540_000_00,
      cumulativeReturnsMinor: 150_000_00,
      endingCorpusNominalMinor: 1_690_000_00,
      endingCorpusRealMinor: 1_594_340_00,
      monthlyPassiveIncomeNominalMinor: 5_633_00,
      monthlyPassiveIncomeRealMinor: 5_314_00,
      annualPassiveIncomeNominalMinor: 67_600_00,
      annualPassiveIncomeRealMinor: 63_773_00,
      inflationAdjustedMonthlyExpenseMinor: 47_700_00,
      expenseCoveragePct: 11.81
    }
  ],
  savingsRateMatrix: [
    {
      savingsRatePct: 20,
      startingMonthlySavingsMinor: 30_000_00,
      finalCorpusNominalMinor: 45_000_000_00,
      finalCorpusRealMinor: 14_000_000_00,
      monthlyPassiveIncomeNominalMinor: 150_000_00,
      monthlyPassiveIncomeRealMinor: 46_666_00,
      yearsToFinancialIndependence: 20
    },
    {
      savingsRatePct: 40,
      startingMonthlySavingsMinor: 60_000_00,
      finalCorpusNominalMinor: 85_000_000_00,
      finalCorpusRealMinor: 26_500_000_00,
      monthlyPassiveIncomeNominalMinor: 283_333_00,
      monthlyPassiveIncomeRealMinor: 88_333_00,
      yearsToFinancialIndependence: 13
    }
  ],
  milestones: [
    {
      id: "tech-gaming-pc",
      name: "High-End RTX Gaming PC",
      category: "tech",
      tierLabel: "Good Gaming PC",
      priceMinor: 20_000_000,
      isCustom: false,
      unlockedNow: false,
      unlockMonths: 3,
      unlockCalendarYear: 2027,
      unlockCalendarMonth: "2027-03",
      progressNowPct: 50,
      affordableAtHorizon: true
    },
    {
      id: "vehicle-suv",
      name: "Mid-Size SUV (Creta / XUV700 class)",
      category: "vehicle",
      tierLabel: "Mid-Size SUV",
      priceMinor: 180_000_000,
      isCustom: false,
      unlockedNow: false,
      unlockMonths: 18,
      unlockCalendarYear: 2028,
      unlockCalendarMonth: "2028-06",
      progressNowPct: 5.5,
      affordableAtHorizon: true
    },
    {
      id: "home-2bhk",
      name: "2BHK Apartment Outright",
      category: "home",
      tierLabel: "2BHK Home",
      priceMinor: 1_100_000_000,
      isCustom: false,
      unlockedNow: false,
      unlockMonths: 108,
      unlockCalendarYear: 2035,
      unlockCalendarMonth: "2035-12",
      progressNowPct: 0.9,
      affordableAtHorizon: true
    }
  ],
  purchasingPowerSummary: [
    {
      category: "tech",
      bestNow: "Console / Creator Laptop",
      bestInThreeYears: "4K RTX 5090 + OLED Battlestation",
      bestInFiveYears: "4K RTX 5090 + OLED Battlestation",
      bestAtHorizon: "4K RTX 5090 + OLED Battlestation"
    },
    {
      category: "vehicle",
      bestNow: "EV Scooter / Commuter Bike",
      bestInThreeYears: "Mid-Size SUV (Creta / XUV700 class)",
      bestInFiveYears: "Premium SUV / Entry Luxury",
      bestAtHorizon: "Luxury Sedan / Performance EV"
    },
    {
      category: "home",
      bestNow: null,
      bestInThreeYears: "2BHK Home Down-Payment (20%)",
      bestInFiveYears: "1BHK / Studio Flat Outright",
      bestAtHorizon: "3BHK / Premium Home Outright"
    }
  ],
  formulaVersion: 1,
  assumptions: {
    rateConvention: "nominal_annual_compounded_monthly",
    inflationAdjustment: "annual_discount_factor",
    withdrawalTiming: "beginning_of_retirement_year",
    limitations: ["Illustrative projection only; returns fluctuate."]
  }
};

describe("RetirementPlanner", () => {
  it("renders salary baseline, corpus & passive income KPIs, and savings ladder matrix", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={client}>
        <PrivacyProvider>
          <RetirementPlanner initialBaseline={BASELINE} initialSimulation={SIMULATION} />
        </PrivacyProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText(/Salary to retirement passive income/i)).toBeInTheDocument();
    expect(screen.getByText(/Retire in 16 yrs/i)).toBeInTheDocument();
    expect(screen.getByText(/Corpus growth vs money saved/i)).toBeInTheDocument();
    expect(screen.getByText(/Monthly passive income vs living expense/i)).toBeInTheDocument();
    expect(screen.getByText(/What car, house, or PC you can buy/i)).toBeInTheDocument();
    expect(screen.getByText(/High-End RTX Gaming PC/i)).toBeInTheDocument();
    expect(screen.getByText(/By Mar 2027 · 3 mos/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply 40%" })).toBeInTheDocument();

    // Add a custom dream PC goal
    await user.type(screen.getByLabelText(/Add something you want/i), "Custom RTX 5090 Build");
    await user.click(screen.getByRole("button", { name: /Add goal/i }));

    // Clicking Apply 40% updates monthly savings to 40% of ₹1.5L = ₹60,000
    await user.click(screen.getByRole("button", { name: "Apply 40%" }));
    expect(screen.getByLabelText(/Monthly Savings \(40% of salary\)/i)).toHaveValue("60000.00");
  });
});
