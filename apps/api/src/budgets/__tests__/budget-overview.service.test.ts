import { describe, expect, it, vi } from "vitest";

import { BudgetController } from "../budget.controller.js";
import { BudgetService } from "../budget.service.js";

describe("BudgetService.getOverview", () => {
  const now = new Date("2026-07-15T10:00:00.000Z");
  const groceriesId = "3fa85f64-5717-4562-b3fc-2c963f66be01";
  const diningId = "3fa85f64-5717-4562-b3fc-2c963f66be02";
  const unbudgetedId = "3fa85f64-5717-4562-b3fc-2c963f66be03";

  it("computes pace summary, category bars, and 6-month trend for requested period", async () => {
    const mockDb = {};
    const mockBudgets = {
      listAllWithCategory: vi.fn().mockResolvedValue([
        {
          budget: {
            id: "11111111-1111-4111-8111-111111111111",
            userId: "user-1",
            categoryId: groceriesId,
            limitMinor: 1_000_000,
            isArchived: false,
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
            updatedAt: new Date("2026-01-01T00:00:00.000Z")
          },
          category: {
            id: groceriesId,
            name: "Groceries",
            icon: "cart",
            color: "#f97316",
            isArchived: false
          }
        },
        {
          budget: {
            id: "22222222-2222-4222-8222-222222222222",
            userId: "user-1",
            categoryId: diningId,
            limitMinor: 500_000,
            isArchived: false,
            createdAt: new Date("2026-01-02T00:00:00.000Z"),
            updatedAt: new Date("2026-01-02T00:00:00.000Z")
          },
          category: {
            id: diningId,
            name: "Dining",
            icon: "utensils",
            color: "#ec4899",
            isArchived: false
          }
        }
      ]),
      categorySpendForMonth: vi.fn().mockResolvedValue(
        new Map<string | null, number>([
          [groceriesId, 600_000],
          [diningId, 450_000],
          [unbudgetedId, 120_000]
        ])
      ),
      categoryDailySpendHistory: vi.fn().mockResolvedValue([])
    };
    const mockCategories = {
      list: vi.fn().mockResolvedValue([
        {
          id: groceriesId,
          userId: "user-1",
          name: "Groceries",
          kind: "expense",
          icon: "cart",
          color: "#f97316",
          isArchived: false,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          updatedAt: new Date("2026-01-01T00:00:00.000Z")
        },
        {
          id: diningId,
          userId: "user-1",
          name: "Dining",
          kind: "expense",
          icon: "utensils",
          color: "#ec4899",
          isArchived: false,
          createdAt: new Date("2026-01-02T00:00:00.000Z"),
          updatedAt: new Date("2026-01-02T00:00:00.000Z")
        },
        {
          id: unbudgetedId,
          userId: "user-1",
          name: "Travel",
          kind: "expense",
          icon: "plane",
          color: "#3b82f6",
          isArchived: false,
          createdAt: new Date("2026-01-03T00:00:00.000Z"),
          updatedAt: new Date("2026-01-03T00:00:00.000Z")
        }
      ])
    };
    const mockAudit = {};

    const service = new BudgetService(
      // @ts-expect-error mock Drizzle db
      mockDb,
      mockBudgets,
      mockCategories,
      mockAudit
    );

    const overview = await service.getOverview(
      "user-1",
      { period: "2026-07", includeArchived: false },
      now
    );

    expect(overview.period).toBe("2026-07");
    expect(overview.isCurrentMonth).toBe(true);
    expect(overview.summary.plannedMinor).toBe(1_500_000);
    expect(overview.summary.spentInBudgetedCategoriesMinor).toBe(1_050_000);
    expect(overview.summary.unbudgetedSpentMinor).toBe(120_000);
    expect(overview.summary.overallUtilizationBps).toBe(7000);
    expect(overview.summary.daysElapsed).toBe(15);
    expect(overview.summary.daysInMonth).toBe(31);
    expect(overview.summary.onTrackCount).toBe(1);
    expect(overview.summary.approachingCount).toBe(1);
    expect(overview.summary.reachedCount).toBe(0);
    expect(overview.trend).toHaveLength(6);
    expect(overview.chartItems).toHaveLength(2);
    expect(overview.chartItems[0]?.categoryName).toBe("Dining");
  });

  it("delegates GET /v1/budgets/overview to BudgetService.getOverview", async () => {
    const mockService = { getOverview: vi.fn().mockResolvedValue({ period: "2026-06" }) };
    const controller = new BudgetController(
      // @ts-expect-error mock BudgetService
      mockService,
      {}
    );

    const res = await controller.overview({ id: "user-1" }, { period: "2026-06" });
    expect(res).toEqual({ period: "2026-06" });
    expect(mockService.getOverview).toHaveBeenCalledWith("user-1", {
      period: "2026-06",
      includeArchived: false
    });
  });
});
