import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  CardsOverview,
  InvestmentPulse,
  MonthlyPace,
  RecentActivityItem,
  RecurringForecast,
  SalaryPulse,
  SpendMix,
  TopSpendingItem
} from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { DashboardOverview } from "./dashboard-overview";

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="recharts-container">{children}</div>
    )
  };
});

const salaryPulse: SalaryPulse = {
  period: "2026-12",
  daysInMonth: 31,
  daysElapsed: 13,
  daysRemaining: 18,
  salarySource: "configured",
  salaryMinor: 10_000_000,
  actualIncomeMinor: 10_000_000,
  spentMinor: 4_000_000,
  investedMinor: 2_500_000,
  savedMinor: 6_000_000,
  leftOfSalaryMinor: 3_500_000,
  committedRemainingMinor: 500_000,
  freeToSpendMinor: 3_000_000,
  dailySafeSpendMinor: 166_666,
  savingsRatePct: 60,
  investedRatePct: 25,
  spentRatePct: 40,
  deltas: {
    spentDeltaPct: -10,
    investedDeltaPct: 15,
    savedDeltaPct: 12
  }
};

const cardsOverview: CardsOverview = {
  period: "2026-12",
  totalCardSpendMinor: 1_500_000,
  totalUnpaidBillsMinor: 600_000,
  trendMonths: ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
  cards: [
    {
      accountId: "123e4567-e89b-42d3-a456-426614174001",
      name: "HDFC Regalia",
      balanceMinor: -1_500_000,
      spentThisMonthMinor: 1_500_000,
      prevMonthSpentMinor: 1_200_000,
      deltaPct: 25,
      txnCount: 7,
      dailySeries: [
        { date: new Date("2026-12-01T00:00:00.000Z"), amountMinor: 500_000 },
        { date: new Date("2026-12-05T00:00:00.000Z"), amountMinor: 1_000_000 }
      ],
      monthlyTrend: [
        { month: "2026-07", amountMinor: 800_000 },
        { month: "2026-08", amountMinor: 900_000 },
        { month: "2026-09", amountMinor: 1_100_000 },
        { month: "2026-10", amountMinor: 1_000_000 },
        { month: "2026-11", amountMinor: 1_200_000 },
        { month: "2026-12", amountMinor: 1_500_000 }
      ],
      statementDay: 15,
      dueDay: 5,
      latestBill: {
        billId: "223e4567-e89b-42d3-a456-426614174001",
        amountDueMinor: 1_000_000,
        paidMinor: 400_000,
        remainingMinor: 600_000,
        dueDate: new Date("2026-12-25T00:00:00.000Z"),
        paymentStatus: "partial"
      }
    }
  ]
};

const monthlyPace: MonthlyPace = {
  period: "2026-12",
  previousPeriod: "2026-11",
  daysInMonth: 31,
  daysElapsed: 13,
  currentTotalMinor: 4_000_000,
  previousTotalMinor: 5_000_000,
  previousSamePointMinor: 3_500_000,
  paceDeltaPct: 14.3,
  points: [
    {
      day: 1,
      date: new Date("2026-12-01T00:00:00.000Z"),
      dailyMinor: 200_000,
      cumulativeMinor: 200_000,
      previousCumulativeMinor: 150_000
    }
  ]
};

const investmentPulse: InvestmentPulse = {
  period: "2026-12",
  investedThisMonthMinor: 2_500_000,
  totalPortfolioMinor: 25_000_000,
  totalReturnPct: 12.5,
  monthly: [
    { month: "2026-07", investedMinor: 2_000_000 },
    { month: "2026-08", investedMinor: 2_000_000 },
    { month: "2026-09", investedMinor: 2_000_000 },
    { month: "2026-10", investedMinor: 2_000_000 },
    { month: "2026-11", investedMinor: 2_000_000 },
    { month: "2026-12", investedMinor: 2_500_000 }
  ],
  allocation: [
    { kind: "investment", valueMinor: 15_000_000, pct: 60, count: 2 },
    { kind: "fixed_deposit", valueMinor: 10_000_000, pct: 40, count: 1 }
  ]
};

const spendMix: SpendMix = {
  range: "1M",
  totalMinor: 4_000_000,
  essential: { amountMinor: 2_500_000, pct: 62.5 },
  lifestyle: { amountMinor: 1_500_000, pct: 37.5 },
  uncategorized: { amountMinor: 0, pct: 0 }
};

const topSpending: TopSpendingItem[] = [
  {
    categoryId: "323e4567-e89b-42d3-a456-426614174001",
    name: "Groceries",
    isArchived: false,
    amountMinor: 1_200_000,
    directAmountMinor: 1_200_000,
    txnCount: 8,
    children: []
  }
];

const recurringForecast: RecurringForecast = {
  range: "1M",
  inMinor: 0,
  outMinor: 500_000,
  netMinor: -500_000,
  upcoming: [
    {
      ruleId: "423e4567-e89b-42d3-a456-426614174001",
      name: "Broadband",
      type: "expense",
      amountMinor: 500_000,
      nextRunAt: new Date("2026-12-20T00:00:00.000Z")
    }
  ]
};

const recentActivity: RecentActivityItem[] = [
  {
    id: "523e4567-e89b-42d3-a456-426614174001",
    accountId: "123e4567-e89b-42d3-a456-426614174001",
    accountName: "HDFC Regalia",
    type: "expense",
    amountMinor: 250_000,
    description: "Swiggy Instamart",
    occurredAt: new Date("2026-12-12T00:00:00.000Z"),
    tags: []
  }
];

function renderDashboard(): ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PrivacyProvider>
        <DashboardOverview
          initialPeriod="2026-12"
          initialSalaryPulse={salaryPulse}
          initialCardsOverview={cardsOverview}
          initialMonthlyPace={monthlyPace}
          initialInvestmentPulse={investmentPulse}
          initialSpendMix={spendMix}
          initialTopSpending={topSpending}
          initialRecurringForecast={recurringForecast}
          initialRecentActivity={recentActivity}
        />
      </PrivacyProvider>
    </QueryClientProvider>
  );
}

describe("DashboardOverview (redesigned)", () => {
  it("renders salary pulse, cards pulse, monthly pace, breakdown, investments, and activity without safety panels", () => {
    renderDashboard();

    expect(screen.getByRole("heading", { name: /December 2026/i })).toBeInTheDocument();
    expect(screen.getByText(/Biggest Drain/i)).toBeInTheDocument();
    expect(screen.getByText(/Invested of Salary/i)).toBeInTheDocument();
    expect(screen.getByText(/Spent on Other/i)).toBeInTheDocument();
    expect(screen.getByText(/Daily Safe Limit/i)).toBeInTheDocument();
    expect(screen.getByText(/Monthly Salary Pulse/i)).toBeInTheDocument();
    expect(screen.getByText(/left of current salary/i)).toBeInTheDocument();
    expect(screen.getByText(/Card-wise spending/i)).toBeInTheDocument();
    expect(screen.getByText("HDFC Regalia")).toBeInTheDocument();
    expect(screen.getByText(/Monthly burn pace/i)).toBeInTheDocument();
    expect(screen.getByText(/Spend mix & top categories/i)).toBeInTheDocument();
    expect(screen.getAllByText("Groceries").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Investments pulse/i)).toBeInTheDocument();
    expect(screen.getByText("Swiggy Instamart")).toBeInTheDocument();

    // Safety and Retirement links exist, and safety panels are moved to /safety
    expect(screen.getByRole("link", { name: /Safety/i })).toHaveAttribute("href", "/safety");
    expect(screen.getByRole("link", { name: /Retirement/i })).toHaveAttribute(
      "href",
      "/retirement"
    );
    expect(screen.queryByText(/Essential Burn/i)).not.toBeInTheDocument();
  });

  it("switches between Recent and Upcoming tabs in the activity panel", async () => {
    const user = userEvent.setup();
    renderDashboard();

    expect(screen.getByText("Swiggy Instamart")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Upcoming" }));
    expect(screen.getByText("Broadband")).toBeInTheDocument();
  });

  it("renders overspent past months with negative leftOfSalaryMinor without crashing", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const overspentPulse: SalaryPulse = {
      ...salaryPulse,
      period: "2026-11",
      daysInMonth: 30,
      daysElapsed: 30,
      daysRemaining: 0,
      spentMinor: 15_000_000,
      investedMinor: 1_350_000,
      savedMinor: -5_000_000,
      leftOfSalaryMinor: -6_350_000,
      committedRemainingMinor: 0,
      freeToSpendMinor: -6_350_000,
      dailySafeSpendMinor: 0,
      savingsRatePct: -50
    };

    render(
      <QueryClientProvider client={client}>
        <PrivacyProvider>
          <DashboardOverview
            initialPeriod="2026-11"
            initialSalaryPulse={overspentPulse}
            initialCardsOverview={cardsOverview}
            initialMonthlyPace={monthlyPace}
            initialInvestmentPulse={investmentPulse}
            initialSpendMix={spendMix}
            initialTopSpending={topSpending}
            initialRecurringForecast={recurringForecast}
            initialRecentActivity={recentActivity}
          />
        </PrivacyProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText(/over current salary/i)).toBeInTheDocument();
  });
});
