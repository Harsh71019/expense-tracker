import { render, screen } from "@testing-library/react";
import type { InsightsOverview } from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { InsightsHub } from "./insights-hub";

vi.mock("../hooks/use-insights-overview", () => ({
  useInsightsOverview: (initialData?: InsightsOverview | null) => ({
    data: initialData ?? undefined
  })
}));

describe("InsightsHub", () => {
  it("renders KPI strip, callouts, and merchant creep cards", () => {
    const overview: InsightsOverview = {
      asOf: new Date("2026-07-15T10:00:00.000Z"),
      month: "2026-07",
      prevMonth: "2026-06",
      summary: {
        currentSpendMinor: 1_200_000,
        prevSpendMinor: 1_000_000,
        momDeltaMinor: 200_000,
        momDeltaPct: 20,
        weekdayDailyAvgMinor: 40_000,
        weekendDailyAvgMinor: 75_000,
        activeRecurringMonthlyMinor: 350_000,
        activeSubscriptionCount: 2
      },
      weekdayVsWeekend: [
        { label: "Weekday daily avg", avgDailyMinor: 40_000, totalMinor: 600_000 },
        { label: "Weekend daily avg", avgDailyMinor: 75_000, totalMinor: 600_000 }
      ],
      topMerchants: [
        {
          description: "Swiggy",
          currentMinor: 320_000,
          prevMinor: 200_000,
          deltaMinor: 120_000,
          txnCount: 7
        }
      ],
      callouts: [
        {
          id: "mom-burn",
          tone: "warning",
          title: "Month-to-date spend is 20.0% above 2026-06",
          detail: "Compares posted expenses in the current IST month.",
          href: "/reports"
        }
      ]
    };

    render(<InsightsHub email="alex@example.com" initialOverview={overview} />);

    expect(screen.getByRole("heading", { name: /Insights & behavior/i })).toBeVisible();
    expect(screen.getByText("Month-to-date spend is 20.0% above 2026-06")).toBeVisible();
    expect(screen.getByText("Swiggy")).toBeVisible();
  });
});
