import { describe, expect, it, vi } from "vitest";
import { ForecastingController } from "../forecasting.controller.js";
import { InsightsOverviewService } from "../insights-overview.service.js";

function mockDbWithQueries(responses: unknown[][]) {
  let index = 0;
  const builder = (): Record<string, unknown> => ({
    from: () => builder(),
    leftJoin: () => builder(),
    where: () => Promise.resolve(responses[index++] ?? [])
  });
  return { select: () => builder() };
}

describe("InsightsOverviewService", () => {
  it("computes MoM burn, weekday vs weekend split, top merchants, and callouts", async () => {
    const asOf = new Date("2026-07-15T12:00:00.000Z"); // Wednesday
    const saturday = new Date("2026-07-11T12:00:00.000Z");
    const lastMonth = new Date("2026-06-15T12:00:00.000Z");

    const db = mockDbWithQueries([
      [
        { amountMinor: 150_000, description: "Swiggy", occurredAt: asOf },
        { amountMinor: 250_000, description: "Swiggy", occurredAt: saturday },
        { amountMinor: 300_000, description: "Amazon", occurredAt: lastMonth }
      ],
      [
        {
          templateType: "expense",
          templateAmountMinor: 49_900,
          rrule: "FREQ=MONTHLY",
          isPaused: false
        }
      ]
    ]);

    const service = new InsightsOverviewService(
      // @ts-expect-error mock DrizzleDb
      db
    );

    const overview = await service.getOverview("user-1", asOf);

    expect(overview.month).toBe("2026-07");
    expect(overview.prevMonth).toBe("2026-06");
    expect(overview.summary.currentSpendMinor).toBe(400_000);
    expect(overview.summary.prevSpendMinor).toBe(300_000);
    expect(overview.summary.momDeltaMinor).toBe(100_000);
    expect(overview.summary.weekdayDailyAvgMinor).toBe(150_000);
    expect(overview.summary.weekendDailyAvgMinor).toBe(250_000);
    expect(overview.summary.activeSubscriptionCount).toBe(1);
    expect(overview.topMerchants[0]?.description).toBe("Swiggy");
    expect(overview.callouts.length).toBeGreaterThan(0);
  });

  it("delegates GET /v1/insights/overview", async () => {
    const mockOverview = { getOverview: vi.fn().mockResolvedValue({ month: "2026-07" }) };
    const controller = new ForecastingController(
      // @ts-expect-error mock service
      {},
      mockOverview
    );

    const res = await controller.getOverview({ id: "user-1" });
    expect(res).toEqual({ month: "2026-07" });
  });
});
