import { describe, expect, it, vi } from "vitest";
import type { MonthlyRollup } from "@treasury-ops/shared";

import { MonthlyReportService } from "../monthly-report.service.js";
import { ReportController } from "../report.controller.js";

function sampleRollup(month: string, income: number, consumption: number): MonthlyRollup {
  return {
    userId: "user-1",
    month,
    byCategory: [],
    byAccount: [],
    totalExpenseMinor: consumption,
    totalIncomeMinor: income,
    totalCashOutflowMinor: consumption,
    totalConsumptionMinor: consumption,
    totalAssetFundingMinor: 100_000,
    consumptionByCategory: [],
    formulaVersion: 2,
    computedAt: new Date("2026-07-15T10:00:00.000Z")
  };
}

describe("MonthlyReportService.getOverview", () => {
  it("computes MoM deltas, savings rate bps, and 4-month trend", async () => {
    const mockRollups = {
      getOrCompute: vi.fn().mockImplementation(async (_u: string, month: string) => {
        if (month === "2026-07") return sampleRollup("2026-07", 2_000_000, 1_200_000);
        if (month === "2026-06") return sampleRollup("2026-06", 1_800_000, 1_000_000);
        return null;
      })
    };
    const mockCategories = { list: vi.fn().mockResolvedValue([]) };

    const service = new MonthlyReportService(
      // @ts-expect-error mock rollup service
      mockRollups,
      mockCategories
    );

    const overview = await service.getOverview("user-1", "2026-07");

    expect(overview.month).toBe("2026-07");
    expect(overview.prevMonth).toBe("2026-06");
    expect(overview.deltas.incomeDeltaMinor).toBe(200_000);
    expect(overview.deltas.consumptionDeltaMinor).toBe(200_000);
    expect(overview.deltas.savingsRateBps).toBe(4000);
    expect(overview.trend).toHaveLength(4);
  });

  it("delegates GET /v1/reports/overview to MonthlyReportService.getOverview", async () => {
    const mockService = { getOverview: vi.fn().mockResolvedValue({ month: "2026-07" }) };
    const controller = new ReportController(
      // @ts-expect-error mock report service
      mockService
    );

    const res = await controller.overview({ id: "user-1" }, { month: "2026-07" });
    expect(res).toEqual({ month: "2026-07" });
    expect(mockService.getOverview).toHaveBeenCalledWith("user-1", "2026-07");
  });
});
