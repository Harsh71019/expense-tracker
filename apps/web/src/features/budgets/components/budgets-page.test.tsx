import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BudgetPage, BudgetsOverviewResponse, Category } from "@treasury-ops/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BudgetsPage } from "./budgets-page";

const mocks = vi.hoisted(() => ({
  useBudgets: vi.fn(),
  useBudgetsOverview: vi.fn(),
  mutateAsync: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn()
}));

vi.mock("../hooks/use-budgets", () => ({ useBudgets: mocks.useBudgets }));
vi.mock("../hooks/use-budgets-overview", () => ({
  useBudgetsOverview: mocks.useBudgetsOverview
}));
vi.mock("../hooks/use-budget-mutations", () => ({
  useArchiveBudget: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false
  }),
  useUpsertBudget: () => ({
    mutateAsync: vi.fn(),
    isPending: false
  })
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError }
}));

const category: Category = {
  id: "3fa85f64-5717-4562-b3fc-2c963f66be01",
  userId: "user-1",
  name: "Groceries",
  kind: "expense",
  icon: "shopping-cart",
  color: "#f97316",
  isArchived: false,
  createdAt: new Date("2026-07-01T00:00:00.000Z"),
  updatedAt: new Date("2026-07-01T00:00:00.000Z")
};

const page: BudgetPage = {
  month: "2026-07",
  computedAt: new Date("2026-07-25T05:00:00.000Z"),
  alertPolicy: { thresholdsBps: [8000, 10_000] },
  overview: {
    plannedMinor: 500_000,
    spentInBudgetedCategoriesMinor: 630_000,
    remainingMinor: -130_000,
    unbudgetedSpentMinor: 50_000,
    activeBudgetCount: 1
  },
  items: [
    {
      budget: {
        id: "3fa85f64-5717-4562-b3fc-2c963f66be00",
        userId: "user-1",
        categoryId: category.id,
        limitMinor: 500_000,
        isArchived: false,
        createdAt: new Date("2026-07-01T00:00:00.000Z"),
        updatedAt: new Date("2026-07-01T00:00:00.000Z")
      },
      category: {
        id: category.id,
        name: category.name,
        icon: category.icon ?? null,
        color: category.color ?? null,
        isArchived: false
      },
      spentMinor: 630_000,
      remainingMinor: -130_000,
      utilizationBps: 12_600,
      pace: {
        method: "historical_curve",
        version: 1,
        asOf: new Date("2026-07-25T05:00:00.000Z"),
        inputWatermark: new Date("2026-07-25T05:00:00.000Z"),
        historyMonths: 3,
        isSufficient: true,
        evidence: ["eligible_history"],
        confidenceBps: 6500,
        expectedSpentMinor: 400_000,
        paceDeltaMinor: 230_000,
        paceRatioBps: 15_750,
        projectedMonthEndMinor: 700_000,
        projectedRangeLowMinor: 600_000,
        projectedRangeHighMinor: 800_000,
        projectedUtilizationBps: 14_000
      },
      state: "reached",
      isEffective: true
    }
  ],
  pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
};

function queryResult(data: BudgetPage): object {
  return {
    data: { pages: [data], pageParams: [null] },
    isPending: false,
    isError: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    refetch: vi.fn(),
    fetchNextPage: vi.fn()
  };
}

describe("BudgetsPage", () => {
  beforeEach(() => {
    mocks.useBudgets.mockReturnValue(queryResult(page));
    mocks.useBudgetsOverview.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
      refetch: vi.fn()
    });
    mocks.mutateAsync.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.toastError.mockReset();
  });

  it("shows live overview and reached-state content without an alert role", () => {
    render(<BudgetsPage initialPage={page} categories={[category]} />);

    expect(screen.getByRole("heading", { name: "Monthly budgets" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Needs attention" })).toBeVisible();
    expect(screen.getByText("Limit reached")).toBeVisible();
    expect(screen.getByText("Over planned amount")).toBeVisible();
    expect(screen.getByText("Informational month-end projection")).toBeVisible();
    expect(screen.getByText("₹7,000.00")).toBeVisible();
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("confirms that archiving leaves transactions unchanged", async () => {
    const user = userEvent.setup();
    render(<BudgetsPage initialPage={page} categories={[category]} />);

    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(screen.getByRole("alertdialog")).toBeVisible();
    expect(screen.getByText(/Transactions are not changed/)).toBeVisible();
  });

  it("offers setup guidance when no budgets exist", () => {
    const emptyPage: BudgetPage = {
      ...page,
      overview: {
        plannedMinor: 0,
        spentInBudgetedCategoriesMinor: 0,
        remainingMinor: 0,
        unbudgetedSpentMinor: 0,
        activeBudgetCount: 0
      },
      items: []
    };
    mocks.useBudgets.mockReturnValue(queryResult(emptyPage));

    render(<BudgetsPage initialPage={emptyPage} categories={[category]} />);

    expect(screen.getByText("No monthly budgets yet")).toBeVisible();
    expect(screen.getByRole("button", { name: "Add your first budget" })).toBeVisible();
    expect(screen.getByRole("link", { name: /prior spending in Reports/ })).toHaveAttribute(
      "href",
      "/reports"
    );
  });

  it("renders KPI strip, pace gauge, chart toggle, and status filters when overview is provided", async () => {
    const user = userEvent.setup();
    const overview: BudgetsOverviewResponse = {
      period: "2026-07",
      currentMonth: "2026-07",
      isCurrentMonth: true,
      computedAt: new Date("2026-07-15T10:00:00.000Z"),
      alertPolicy: { thresholdsBps: [8000, 10_000] },
      overview: page.overview,
      summary: {
        ...page.overview,
        overallUtilizationBps: 12_600,
        expectedUtilizationBps: 4839,
        daysElapsed: 15,
        daysInMonth: 31,
        onTrackCount: 0,
        approachingCount: 0,
        reachedCount: 1
      },
      chartItems: [
        {
          categoryId: category.id,
          categoryName: category.name,
          color: "#f97316",
          limitMinor: 500_000,
          spentMinor: 630_000,
          projectedMinor: 700_000,
          utilizationBps: 12_600,
          state: "reached"
        }
      ],
      trend: [
        {
          month: "2026-07",
          label: "Jul 26",
          plannedMinor: 500_000,
          spentMinor: 630_000,
          unbudgetedMinor: 50_000
        }
      ],
      items: page.items
    };

    mocks.useBudgetsOverview.mockReturnValue({
      data: overview,
      isPending: false,
      isError: false,
      refetch: vi.fn()
    });

    render(<BudgetsPage initialPage={null} initialOverview={overview} categories={[category]} />);

    expect(screen.getByText("Monthly pace gauge")).toBeVisible();
    expect(screen.getByText("Category limits vs spending")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "6M Trend" }));
    expect(screen.getByText("6-month adherence trend")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "On track" }));
    expect(screen.getByText("No matching budgets")).toBeVisible();
  });
});
