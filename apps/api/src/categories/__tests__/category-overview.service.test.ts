import { describe, expect, it, vi } from "vitest";
import { CategoryController } from "../category.controller.js";
import { CategoryOverviewService } from "../category-overview.service.js";

function mockDbWithResponses(responses: unknown[][]) {
  let idx = 0;
  const builder = (): Record<string, unknown> => ({
    from: () => builder(),
    leftJoin: () => builder(),
    where: () => Promise.resolve(responses[idx++] ?? [])
  });
  return { select: () => builder() };
}

describe("CategoryOverviewService", () => {
  const catId = "11111111-1111-4111-8111-111111111111";

  it("computes category summary metrics, rule hits, and top spending categories", async () => {
    const db = mockDbWithResponses([
      [{ categoryId: catId }],
      [{ categoryId: catId, limitMinor: 500_000, isArchived: false }],
      [],
      [{ txnCount: 2, spentMinor: "45000" }]
    ]);

    const mockCategories = {
      list: vi.fn().mockResolvedValue([
        {
          id: catId,
          userId: "u1",
          name: "Food",
          kind: "expense",
          icon: "utensils",
          color: "#f97316",
          isArchived: false,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ])
    };

    const service = new CategoryOverviewService(
      // @ts-expect-error mock db
      db,
      mockCategories
    );

    const overview = await service.getOverview("u1", "2026-07");
    expect(overview.period).toBe("2026-07");
    expect(overview.summary.activeCount).toBe(1);
    expect(overview.summary.ruleCoveredCount).toBe(1);
    expect(overview.summary.budgetedCount).toBe(1);
    expect(overview.summary.uncategorizedTxnCount).toBe(2);
    expect(overview.summary.uncategorizedSpentMinor).toBe(45_000);
  });

  it("delegates GET /v1/categories/overview", async () => {
    const mockOverview = { getOverview: vi.fn().mockResolvedValue({ period: "2026-07" }) };
    const controller = new CategoryController(
      // @ts-expect-error mock service
      {},
      undefined,
      mockOverview
    );

    const res = await controller.overview({ id: "u1" }, { period: "2026-07" });
    expect(res).toEqual({ period: "2026-07" });
    expect(mockOverview.getOverview).toHaveBeenCalledWith("u1", "2026-07");
  });
});
