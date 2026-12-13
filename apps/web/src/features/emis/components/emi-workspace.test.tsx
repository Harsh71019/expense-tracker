import type { EmiOverview, EmiPlan } from "@treasury-ops/shared";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PrivacyProvider } from "@/lib/privacy/privacy-context";

import { EmiWorkspace } from "./emi-workspace";

const mocks = vi.hoisted(() => ({
  overview: vi.fn(),
  refetch: vi.fn()
}));

vi.mock("../hooks/use-emis", () => ({
  useEmiOverview: (initial: EmiOverview | null) => mocks.overview(initial)
}));

vi.mock("./create-emi-plan-sheet", () => ({
  CreateEmiPlanSheet: ({ open }: Readonly<{ open: boolean }>) =>
    open ? <div role="dialog">Create EMI dialog</div> : null
}));

const activePlan: EmiPlan = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "u1",
  accountId: "22222222-2222-4222-8222-222222222222",
  accountName: "HDFC Regalia",
  name: "MacBook Pro EMI",
  merchantName: "Apple India",
  originalPrincipalMinor: 12_000_000,
  totalInstallments: 6,
  interestRateBps: 1400,
  expectedMonthlyPrincipalMinor: 2_000_000,
  expectedMonthlyInterestMinor: 100_000,
  startDate: new Date("2026-10-01T00:00:00.000Z"),
  firstInstallmentDate: new Date("2026-11-05T00:00:00.000Z"),
  billingDay: 5,
  status: "active",
  purchaseTransactionId: null,
  conversionCreditTransactionId: null,
  notes: null,
  observedInstallmentsCount: 2,
  remainingInstallmentsCount: 4,
  billedPrincipalMinor: 4_000_000,
  billedInterestMinor: 240_000,
  remainingPrincipalMinor: 8_000_000,
  nextExpectedInstallment: {
    installmentNumber: 3,
    expectedDate: new Date("2026-12-05T00:00:00.000Z"),
    expectedPrincipalMinor: 2_000_000,
    expectedInterestMinor: 100_000,
    expectedTotalMinor: 2_100_000
  },
  createdAt: new Date("2026-10-01T00:00:00.000Z"),
  updatedAt: new Date("2026-11-05T00:00:00.000Z")
};

const completedPlan: EmiPlan = {
  ...activePlan,
  id: "33333333-3333-4333-8333-333333333333",
  accountId: "44444444-4444-4444-8444-444444444444",
  accountName: "ICICI Sapphiro",
  name: "Flight Tickets EMI",
  merchantName: "MakeMyTrip",
  originalPrincipalMinor: 3_000_000,
  totalInstallments: 3,
  observedInstallmentsCount: 3,
  remainingInstallmentsCount: 0,
  billedPrincipalMinor: 3_000_000,
  billedInterestMinor: 90_000,
  remainingPrincipalMinor: 0,
  status: "completed",
  nextExpectedInstallment: null
};

const overviewFixture: EmiOverview = {
  summary: {
    totalActivePlans: 1,
    totalCompletedPlans: 1,
    totalCancelledPlans: 0,
    totalObservedInstallments: 5,
    totalOriginalPrincipalMinor: 15_000_000,
    totalBilledPrincipalMinor: 7_000_000,
    totalBilledInterestMinor: 330_000,
    totalRemainingPrincipalMinor: 8_000_000,
    upcomingInstallmentsCount: 1,
    nextExpectedTotalMinor: 2_100_000,
    totalProjectedInterestMinor: 400_000,
    principalPaidPct: 47,
    avgInterestRateBps: 1400
  },
  byAccount: [
    {
      accountId: activePlan.accountId,
      accountName: "HDFC Regalia",
      cardBalanceMinor: -9_500_000,
      activePlansCount: 1,
      completedPlansCount: 0,
      remainingPrincipalMinor: 8_000_000,
      nextExpectedInstallment: activePlan.nextExpectedInstallment
    },
    {
      accountId: completedPlan.accountId,
      accountName: "ICICI Sapphiro",
      cardBalanceMinor: 0,
      activePlansCount: 0,
      completedPlansCount: 1,
      remainingPrincipalMinor: 0,
      nextExpectedInstallment: null
    }
  ],
  monthlySchedule: [
    {
      month: "2026-12",
      label: "Dec 26",
      principalMinor: 2_000_000,
      interestMinor: 100_000,
      totalMinor: 2_100_000,
      installmentsCount: 1
    }
  ],
  plans: [activePlan, completedPlan]
};

describe("EmiWorkspace", () => {
  beforeEach(() => {
    mocks.overview.mockReset();
    mocks.refetch.mockReset();
    mocks.overview.mockImplementation((initial: EmiOverview | null) => ({
      data: initial,
      isError: false,
      refetch: mocks.refetch
    }));
  });

  it("renders KPI strip, hero, analytics, and filters active vs completed plans", () => {
    render(
      <PrivacyProvider>
        <EmiWorkspace initialOverview={overviewFixture} />
      </PrivacyProvider>
    );

    expect(screen.getByRole("heading", { name: "EMI Plans" })).toBeVisible();
    expect(screen.getByText("Credit Card EMI Exposure")).toBeVisible();
    expect(screen.getByText("MacBook Pro EMI")).toBeVisible();
    expect(screen.queryByText("Flight Tickets EMI")).toBeNull();

    // Switch to Completed tab
    fireEvent.click(screen.getByRole("button", { name: "Completed" }));
    expect(screen.getByText("Flight Tickets EMI")).toBeVisible();
    expect(screen.queryByText("MacBook Pro EMI")).toBeNull();

    // Switch to All and search
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByText("MacBook Pro EMI")).toBeVisible();
    expect(screen.getByText("Flight Tickets EMI")).toBeVisible();

    fireEvent.change(screen.getByLabelText("Search EMI plans"), {
      target: { value: "Apple" }
    });
    expect(screen.getByText("MacBook Pro EMI")).toBeVisible();
    expect(screen.queryByText("Flight Tickets EMI")).toBeNull();
  });

  it("renders retry state when overview fails to load", () => {
    mocks.overview.mockReturnValue({
      data: undefined,
      isError: true,
      refetch: mocks.refetch
    });

    render(
      <PrivacyProvider>
        <EmiWorkspace initialOverview={null} />
      </PrivacyProvider>
    );

    expect(screen.getByText("Could not load EMI overview")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});
