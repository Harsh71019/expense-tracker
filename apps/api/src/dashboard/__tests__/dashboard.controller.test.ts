import { describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { DashboardController } from "../dashboard.controller.js";
import type { DashboardService } from "../dashboard.service.js";

describe("DashboardController", () => {
  it("passes the authenticated tenant to monthly spending", async () => {
    const monthlySpending = {
      period: "2026-08",
      asOf: new Date("2026-08-03T06:00:00.000Z"),
      totalMinor: 1_000,
      daily: [],
      weekly: []
    };
    const getMonthlySpending = vi.fn().mockResolvedValue(monthlySpending);
    const controller = new DashboardController(
      focusedTestDouble<DashboardService>({ getMonthlySpending })
    );

    await expect(controller.getMonthlySpending({ id: "user-a" })).resolves.toEqual(monthlySpending);
    expect(getMonthlySpending).toHaveBeenCalledWith("user-a");
  });

  it("parses period and delegates salary pulse, cards overview, monthly pace, and investment pulse", async () => {
    const getSalaryPulse = vi.fn().mockResolvedValue({ period: "2026-12" });
    const getCardsOverview = vi.fn().mockResolvedValue({ period: "2026-12" });
    const getMonthlyPace = vi.fn().mockResolvedValue({ period: "2026-12" });
    const getInvestmentPulse = vi.fn().mockResolvedValue({ period: "2026-12" });
    const controller = new DashboardController(
      focusedTestDouble<DashboardService>({
        getSalaryPulse,
        getCardsOverview,
        getMonthlyPace,
        getInvestmentPulse
      })
    );

    await controller.getSalaryPulse({ id: "user-a" }, { period: "2026-12" });
    await controller.getCardsOverview({ id: "user-a" }, { period: "2026-12" });
    await controller.getMonthlyPace({ id: "user-a" }, {});
    await controller.getInvestmentPulse({ id: "user-a" }, { period: "2026-11" });

    expect(getSalaryPulse).toHaveBeenCalledWith("user-a", "2026-12");
    expect(getCardsOverview).toHaveBeenCalledWith("user-a", "2026-12");
    expect(getMonthlyPace).toHaveBeenCalledWith("user-a", undefined);
    expect(getInvestmentPulse).toHaveBeenCalledWith("user-a", "2026-11");
  });

  it("delegates lifetime stats with the authenticated tenant", async () => {
    const getLifetimeStats = vi.fn().mockResolvedValue({ span: { totalTransactions: 42 } });
    const controller = new DashboardController(
      focusedTestDouble<DashboardService>({ getLifetimeStats })
    );

    await expect(controller.getLifetimeStats({ id: "user-a" })).resolves.toEqual({
      span: { totalTransactions: 42 }
    });
    expect(getLifetimeStats).toHaveBeenCalledWith("user-a");
  });

  it("parses period and delegates spending quotes with the authenticated tenant", async () => {
    const getSpendingQuotes = vi.fn().mockResolvedValue({ context: { dateKey: "2026-12-14" } });
    const controller = new DashboardController(
      focusedTestDouble<DashboardService>({ getSpendingQuotes })
    );

    await controller.getSpendingQuotes({ id: "user-a" }, { period: "2026-12" });
    await controller.getSpendingQuotes({ id: "user-a" }, {});

    expect(getSpendingQuotes).toHaveBeenNthCalledWith(1, "user-a", "2026-12");
    expect(getSpendingQuotes).toHaveBeenNthCalledWith(2, "user-a", undefined);
  });
});
