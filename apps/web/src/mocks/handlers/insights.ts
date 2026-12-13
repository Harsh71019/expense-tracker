import type { HttpHandler } from "msw";

import type { MockHttp } from "./types";

export function insightsHandlers(http: MockHttp): HttpHandler[] {
  return [
    http.get("/v1/insights/overview", ({ response }) => {
      return response(200).json({
        asOf: new Date().toISOString(),
        month: "2026-07",
        prevMonth: "2026-06",
        summary: {
          currentSpendMinor: 1_200_000,
          prevSpendMinor: 1_050_000,
          momDeltaMinor: 150_000,
          momDeltaPct: 14.3,
          weekdayDailyAvgMinor: 42_000,
          weekendDailyAvgMinor: 68_000,
          activeRecurringMonthlyMinor: 350_000,
          activeSubscriptionCount: 3
        },
        weekdayVsWeekend: [
          { label: "Weekday daily avg", avgDailyMinor: 42_000, totalMinor: 630_000 },
          { label: "Weekend daily avg", avgDailyMinor: 68_000, totalMinor: 570_000 }
        ],
        topMerchants: [
          {
            description: "Swiggy",
            currentMinor: 320_000,
            prevMinor: 210_000,
            deltaMinor: 110_000,
            txnCount: 8
          }
        ],
        callouts: [
          {
            id: "mom-burn",
            tone: "warning" as const,
            title: "Month-to-date spend is 14.3% above 2026-06",
            detail: "Compares posted non-transfer ordinary expenses in the current IST month.",
            href: "/reports"
          }
        ]
      });
    })
  ];
}
