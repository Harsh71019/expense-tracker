import type {
  Asset,
  AssetOverviewItem,
  BudgetProgress,
  BudgetsOverviewResponse,
  Category,
  CategoryRollupNode,
  Goal,
  GoalFeasibilityReport,
  MonthlyReport,
  ProtectionSnapshot,
  ReportDeltas,
  ReportsOverview,
  SalaryStatistics,
  SalaryVersion,
  SpendingWarning,
  TopCategorySpendItem
} from "@treasury-ops/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { AssetCard } from "@/features/assets/components/asset-card";
import { BudgetsAnalyticsPanel } from "@/features/budgets/components/budgets-analytics-panel";
import { CategoryCard } from "@/features/categories/components/category-card";
import { CategoriesChart } from "@/features/categories/components/categories-chart";
import { ProtectionProfileForm } from "@/features/financial-profile/components/protection-profile-form";
import { SalaryHistory } from "@/features/financial-profile/components/salary-history";
import { SalaryStatisticsPanel } from "@/features/financial-profile/components/salary-statistics-panel";
import { GoalCard } from "@/features/goals/components/goal-card";
import { GoalFeasibilityStudio } from "@/features/goals/components/goal-feasibility-studio";
import { CategoryBreakdownPanel } from "@/features/reports/components/category-breakdown-panel";
import { ReportTotals } from "@/features/reports/components/report-totals";
import { ReportVarianceChart } from "@/features/reports/components/report-variance-chart";
import { WarningCard } from "@/features/spending-warnings/components/warning-card";
import { TxnFilters } from "@/features/transactions/components/txn-filters";
import { PrivacyProvider } from "@/lib/privacy/privacy-context";

vi.mock("next/navigation", () => ({
  usePathname: () => "/transactions",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams()
}));

function renderWithProviders(ui: ReactNode, privacyEnabled = true): ReturnType<typeof render> {
  if (privacyEnabled) {
    window.localStorage.setItem("treasury-ops-privacy-mode", "true");
  } else {
    window.localStorage.removeItem("treasury-ops-privacy-mode");
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PrivacyProvider>{ui}</PrivacyProvider>
    </QueryClientProvider>
  );
}

afterEach(() => {
  window.localStorage.clear();
});

describe("Privacy and UI regression suite (synthetic fixtures)", () => {
  it("masks Reports MoM deltas and category/subcategory breakdown amounts", () => {
    const childNode: CategoryRollupNode = {
      categoryId: "3fa85f64-5717-4562-b3fc-2c963f66c102",
      parentCategoryId: "3fa85f64-5717-4562-b3fc-2c963f66c101",
      depth: 1,
      name: "Coffee",
      isArchived: false,
      directSpentMinor: 45_600,
      directIncomeMinor: 0,
      directTxnCount: 3,
      totalSpentMinor: 45_600,
      totalIncomeMinor: 0,
      totalTxnCount: 3
    };
    const rootNode: CategoryRollupNode = {
      categoryId: "3fa85f64-5717-4562-b3fc-2c963f66c101",
      depth: 0,
      name: "Dining",
      isArchived: false,
      directSpentMinor: 100_000,
      directIncomeMinor: 0,
      directTxnCount: 2,
      totalSpentMinor: 145_600,
      totalIncomeMinor: 0,
      totalTxnCount: 5
    };
    const rollup: MonthlyReport = {
      userId: "user-1",
      month: "2026-07",
      totalIncomeMinor: 1_500_000,
      totalExpenseMinor: 350_000,
      totalConsumptionMinor: 250_000,
      totalAssetFundingMinor: 100_000,
      totalCashOutflowMinor: 350_000,
      consumptionByCategory: [],
      byCategory: [],
      byAccount: [],
      consumptionTree: [rootNode, childNode],
      formulaVersion: 1,
      computedAt: new Date("2026-07-15T00:00:00.000Z")
    };
    const deltas: ReportDeltas = {
      consumptionDeltaMinor: 32_100,
      assetFundingDeltaMinor: 15_000,
      incomeDeltaMinor: 88_000,
      savingsDeltaMinor: 55_900,
      savingsRateBps: 8_333,
      prevSavingsRateBps: 7_900,
      rollingAvgConsumptionMinor: 240_000,
      rollingAvgIncomeMinor: 1_450_000
    };

    const { container } = renderWithProviders(
      <>
        <ReportTotals rollup={rollup} deltas={deltas} />
        <CategoryBreakdownPanel rollup={rollup} />
      </>
    );

    expect(container.textContent).not.toContain("321");
    expect(container.textContent).not.toContain("1,456");
    expect(container.textContent).not.toContain("456.00");
    expect(container.textContent).toContain("••••");
  });

  it("masks Categories card monthly spend/earned, budget meter, and subcategory amounts", () => {
    const parent: Category = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66c201",
      userId: "user-1",
      name: "Housing",
      kind: "expense",
      isArchived: false,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z")
    };
    const child: Category = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66c202",
      userId: "user-1",
      parentId: parent.id,
      name: "Utilities",
      kind: "expense",
      isArchived: false,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z")
    };
    const budget: BudgetProgress = {
      budget: {
        id: "3fa85f64-5717-4562-b3fc-2c963f66b201",
        userId: "user-1",
        categoryId: parent.id,
        limitMinor: 500_000,
        isArchived: false,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z")
      },
      category: {
        id: parent.id,
        name: parent.name,
        icon: null,
        color: null,
        isArchived: false
      },
      spentMinor: 312_400,
      remainingMinor: 187_600,
      utilizationBps: 6_248,
      pace: {
        method: "linear_calendar",
        version: 1,
        asOf: new Date("2026-07-15T00:00:00.000Z"),
        inputWatermark: new Date("2026-07-15T00:00:00.000Z"),
        historyMonths: 0,
        isSufficient: true,
        evidence: ["eligible_history"],
        confidenceBps: 8_500,
        expectedSpentMinor: 241_950,
        paceDeltaMinor: 70_450,
        paceRatioBps: 12_911,
        projectedMonthEndMinor: 645_000,
        projectedRangeLowMinor: 600_000,
        projectedRangeHighMinor: 690_000,
        projectedUtilizationBps: 12_900
      },
      state: "under",
      isEffective: true
    };
    const statsMap = new Map([
      [parent.id, { spentMinor: 312_400, incomeMinor: 0, txnCount: 4 }],
      [child.id, { spentMinor: 84_200, incomeMinor: 0, txnCount: 2 }]
    ]);

    const { container } = renderWithProviders(
      <CategoryCard
        parent={parent}
        subcategories={[child]}
        categories={[parent, child]}
        stats={statsMap.get(parent.id)}
        budget={budget}
        categoryStatsMap={statsMap}
        onArchive={vi.fn()}
      />
    );

    expect(container.textContent).not.toContain("3,124");
    expect(container.textContent).not.toContain("842.00");
    expect(container.textContent).not.toContain("5,000");
    expect(container.textContent).toContain("₹ ••••••");
  });

  it("masks Goals feasibility studio amounts/explainability and avoids contradictory overdue verdict", () => {
    const overdueGoal: Goal = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66g101",
      userId: "user-1",
      name: "Emergency Fund",
      targetMinor: 1_000_000,
      targetDate: new Date("2025-12-01T00:00:00.000Z"),
      fundingMode: "manual_envelope",
      priority: 1,
      status: "active",
      startedMinor: 0,
      progressMinor: 250_000,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
      updatedAt: new Date("2025-01-01T00:00:00.000Z")
    };
    const alloc = {
      goalId: overdueGoal.id,
      goalName: overdueGoal.name,
      priority: 1,
      targetDate: overdueGoal.targetDate ?? null,
      targetMinor: overdueGoal.targetMinor,
      progressMinor: overdueGoal.progressMinor,
      remainingMinor: 750_000,
      requiredMonthlyMinor: 750_000,
      allocatedMonthlyMinor: 125_000,
      monthlyFundingGapMinor: 625_000,
      monthlyFundingSurplusMinor: 0,
      projectedRange: { optimisticDate: null, baselineDate: null, pessimisticDate: null },
      status: "overdue" as const,
      explainability: "Allocated ₹1250/mo is below required ₹7500/mo."
    };
    const feasibility: GoalFeasibilityReport = {
      asOf: new Date("2026-07-01T00:00:00.000Z"),
      forecastSnapshotId: null,
      forecastComputedAt: null,
      isForecastSufficient: true,
      isForecastStale: false,
      forecastModel: "trailing_median",
      safetyBufferVersion: 1,
      safetyBufferMode: "fixed_amount",
      conservativeAvailableMonthlyMinor: 210_000,
      totalRequiredMonthlyMinor: 750_000,
      monthlySurplusMinor: -540_000,
      liquidBalanceMinor: 330_000,
      safetyBufferTargetMinor: 600_000,
      liquidBufferGapMinor: 270_000,
      assumptions: {
        monthlyEssentialOutflowMinor: 200_000,
        isBufferDeficitDeducted: false
      },
      scenarios: [
        {
          scenarioType: "priority_order",
          name: "Priority Order",
          description: "Synthetic scenario",
          totalAllocatedMonthlyMinor: 125_000,
          unallocatedSurplusMinor: 85_000,
          allocations: [alloc]
        }
      ]
    };

    const { container } = renderWithProviders(
      <>
        <GoalFeasibilityStudio
          feasibility={feasibility}
          safetyBuffer={null}
          activeGoals={[overdueGoal]}
          selectedScenarioType="priority_order"
          onSelectScenarioType={vi.fn()}
        />
        <GoalCard goal={overdueGoal} plan={undefined} accountName={undefined} allocation={alloc} />
      </>
    );

    expect(container.textContent).not.toContain("6,000.00");
    expect(container.textContent).not.toContain("2,100.00");
    expect(container.textContent).not.toContain("7,500.00");
    expect(container.textContent).not.toContain("1,250.00");
    expect(container.textContent).not.toContain("₹1250");
    expect(container.textContent).not.toContain("₹7500");
    expect(container.textContent).not.toMatch(/On track for/i);
    expect(container.textContent).toMatch(/Overdue since/i);
  });

  it("masks Patterns alert narratives and Assets gain/loss in privacy mode", () => {
    const warning: SpendingWarning = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66w101",
      userId: "user-1",
      fingerprint: "v1:overall_spend_spike:2026-07",
      kind: "overall_spend_spike",
      severity: "high",
      status: "active",
      windowStart: new Date("2026-07-17T00:00:00.000Z"),
      windowEnd: new Date("2026-07-24T00:00:00.000Z"),
      detectorVersion: 1,
      firstDetectedAt: new Date("2026-07-24T00:00:00.000Z"),
      lastDetectedAt: new Date("2026-07-24T00:00:00.000Z"),
      evidence: {
        kind: "overall_spend_spike",
        currentMinor: 1_240_000,
        baselineMedianMinor: 738_000,
        deltaMinor: 502_000,
        ratioBasisPoints: 16_802,
        windowStart: new Date("2026-07-17T00:00:00.000Z"),
        windowEnd: new Date("2026-07-24T00:00:00.000Z"),
        baselineWindowCount: 8,
        baselineExpenseCount: 46
      }
    };
    const asset: Asset = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66a101",
      userId: "user-1",
      name: "Index Fund",
      kind: "investment",
      openedAt: new Date("2025-01-01T00:00:00.000Z"),
      isClosed: false,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-07-01T00:00:00.000Z")
    };
    const overviewItem: AssetOverviewItem = {
      asset,
      currentValueMinor: 5_000_000,
      investedCostMinor: 4_000_000,
      unrealizedGainMinor: 1_000_000,
      unrealizedGainPct: 25,
      latestSource: "manual",
      valuedAt: new Date("2026-07-01T00:00:00.000Z"),
      isStale: false,
      sparklineMinor: [4_000_000, 5_000_000]
    };

    const { container } = renderWithProviders(
      <>
        <WarningCard warning={warning} onDismissed={vi.fn()} />
        <AssetCard
          asset={asset}
          netWorthEntry={undefined}
          overviewItem={overviewItem}
          onAddValuation={vi.fn()}
        />
      </>
    );

    expect(container.textContent).not.toContain("12,400.00");
    expect(container.textContent).not.toContain("7,380.00");
    expect(container.textContent).not.toContain("10K");
    expect(container.textContent).toContain("+25.0%");
  });

  it("masks Settings Income salary stats/history and prefilled employer cover", () => {
    const stats: SalaryStatistics = {
      salaryVersionId: "3fa85f64-5717-4562-b3fc-2c963f66s101",
      computedAt: new Date("2026-07-01T00:00:00.000Z"),
      currentNetMonthlySalaryMinor: 12_345_600,
      annualizedNetIncomeMinor: 148_147_200,
      netHourlyWageMinor: 71_000,
      eightHourWorkdayEquivalentMinor: 568_000,
      effectiveFrom: new Date("2026-04-01T00:00:00.000Z"),
      monthlyWorkMinutes: 10_440,
      dataQuality: "complete",
      formulaVersion: 1,
      limitations: [],
      assumptions: {
        monthsPerYear: 12,
        minutesPerHour: 60,
        standardWorkdayMinutes: 480,
        monthlyWorkMinutes: 10_440,
        incomeStability: "stable",
        expectedAnnualIncrementBps: null,
        rounding: "half_up"
      }
    };
    const version: SalaryVersion = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66s101",
      userId: "user-1",
      netMonthlySalaryMinor: 12_345_600,
      annualCtcMinor: 180_000_000,
      effectiveFrom: new Date("2026-04-01T00:00:00.000Z"),
      source: "manually_confirmed",
      createdAt: new Date("2026-04-01T00:00:00.000Z")
    };
    const protection: ProtectionSnapshot = {
      id: "3fa85f64-5717-4562-b3fc-2c963f66p101",
      userId: "user-1",
      effectiveFrom: new Date("2026-04-01T00:00:00.000Z"),
      termCoverStatus: "employer_only",
      independentTermCoverMinor: null,
      independentTermExpiresOn: null,
      employerTermCoverMinor: 50_000_000,
      termNotApplicableReason: null,
      healthCoverStatus: "employer_only",
      independentHealthBaseCoverMinor: null,
      independentHealthSuperTopUpMinor: null,
      independentHealthExpiresOn: null,
      employerHealthCoverMinor: 10_000_000,
      dependantCount: 0,
      createdAt: new Date("2026-04-01T00:00:00.000Z")
    };

    const { container } = renderWithProviders(
      <>
        <SalaryStatisticsPanel statistics={stats} />
        <SalaryHistory
          versions={[version]}
          currentVersionId={version.id}
          asOf={new Date("2026-07-01T00:00:00.000Z")}
          onAddSalaryChange={vi.fn()}
        />
        <ProtectionProfileForm snapshot={protection} onSaved={vi.fn()} />
      </>
    );

    expect(container.textContent).not.toContain("1,23,456");
    expect(container.textContent).not.toContain("18,00,000");
    expect(screen.getByLabelText("Employer term cover (sum assured)")).toHaveValue("₹ ••••••");
    expect(screen.getByLabelText("Employer health cover")).toHaveValue("₹ ••••••");
  });

  it("renders short mobile nav label for Transactions, non-duplicate amount range placeholders, and responsive Budgets/Charts", async () => {
    const user = userEvent.setup();
    const topCategories: TopCategorySpendItem[] = [
      {
        categoryId: "3fa85f64-5717-4562-b3fc-2c963f66c301",
        name: "Very Long Category Name One",
        color: "#0ea5e9",
        spentMinor: 250_000,
        limitMinor: 300_000,
        utilizationBps: 8_333,
        txnCount: 4
      }
    ];
    const reportsOverview: ReportsOverview = {
      month: "2026-07",
      prevMonth: "2026-06",
      report: null,
      prevReport: null,
      deltas: {
        consumptionDeltaMinor: 50_000,
        assetFundingDeltaMinor: 0,
        incomeDeltaMinor: 0,
        savingsDeltaMinor: -50_000,
        savingsRateBps: 7_500,
        prevSavingsRateBps: 8_000,
        rollingAvgConsumptionMinor: 225_000,
        rollingAvgIncomeMinor: 1_000_000
      },
      trend: [],
      categoryVariance: [
        {
          name: "Very Long Category Name One",
          currentMinor: 250_000,
          previousMinor: 200_000,
          deltaMinor: 50_000
        }
      ]
    };
    const budgetsOverview: BudgetsOverviewResponse = {
      period: "2026-07",
      currentMonth: "2026-07",
      isCurrentMonth: true,
      computedAt: new Date("2026-07-15T00:00:00.000Z"),
      alertPolicy: { thresholdsBps: [8_000, 10_000] },
      overview: {
        plannedMinor: 1_000_000,
        spentInBudgetedCategoriesMinor: 500_000,
        remainingMinor: 500_000,
        unbudgetedSpentMinor: 0,
        activeBudgetCount: 4
      },
      summary: {
        plannedMinor: 1_000_000,
        spentInBudgetedCategoriesMinor: 500_000,
        remainingMinor: 500_000,
        unbudgetedSpentMinor: 0,
        activeBudgetCount: 4,
        overallUtilizationBps: 5_000,
        expectedUtilizationBps: 4_839,
        daysElapsed: 15,
        daysInMonth: 31,
        onTrackCount: 3,
        approachingCount: 1,
        reachedCount: 0
      },
      chartItems: [],
      trend: [],
      items: []
    };

    renderWithProviders(
      <>
        <MobileBottomNav />
        <TxnFilters filters={{ limit: 50 }} />
        <BudgetsAnalyticsPanel data={budgetsOverview} />
        <CategoriesChart categories={topCategories} />
        <ReportVarianceChart overview={reportsOverview} />
      </>,
      false
    );

    const txnLink = screen.getByRole("link", { name: "Transactions" });
    expect(txnLink.textContent).toContain("Txns");

    await user.click(screen.getByRole("button", { name: "Amount range mode" }));
    expect(screen.getByPlaceholderText("Min")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Max")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Min ₹")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Max ₹")).not.toBeInTheDocument();

    expect(screen.getByText(/Benchmark: 48%/)).toBeInTheDocument();
    expect(screen.getByText("Approaching")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Top expense categories bar chart" })
    ).toBeInTheDocument();
  });
});
