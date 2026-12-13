import { describe, expect, it, vi } from "vitest";
import { CategoryRuleController } from "../category-rule.controller.js";
import { CategoryRulesOverviewService } from "../category-rules-overview.service.js";

function mockDb(expenses: unknown[]) {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(expenses)
        })
      })
    })
  };
}

describe("CategoryRulesOverviewService", () => {
  const catId = "11111111-1111-4111-8111-111111111111";
  const ruleId = "22222222-2222-4222-8222-222222222222";

  it("computes auto-match rate, per-rule hit counts, and unmatched merchants", async () => {
    const db = mockDb([
      { description: "Swiggy Instamart", categoryId: catId, amountMinor: 50_000 },
      { description: "Uber Trip", categoryId: null, amountMinor: 35_000 }
    ]);

    const mockRules = {
      list: vi.fn().mockResolvedValue([
        {
          id: ruleId,
          userId: "u1",
          pattern: "swiggy",
          categoryId: catId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ])
    };
    const mockCats = {
      list: vi.fn().mockResolvedValue([
        {
          id: catId,
          userId: "u1",
          name: "Food",
          kind: "expense",
          isArchived: false,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ])
    };

    const service = new CategoryRulesOverviewService(
      // @ts-expect-error mock db
      db,
      mockRules,
      mockCats
    );

    const overview = await service.getOverview("u1");
    expect(overview.totalRules).toBe(1);
    expect(overview.autoMatchRatePct).toBe(50);
    expect(overview.ruleHitCounts[0]?.hitCount).toBe(1);
    expect(overview.topUnmatchedMerchants[0]?.description).toBe("Uber Trip");
  });

  it("delegates GET /v1/category-rules/overview", async () => {
    const mockOverview = { getOverview: vi.fn().mockResolvedValue({ totalRules: 1 }) };
    const controller = new CategoryRuleController(
      // @ts-expect-error mock service
      {},
      undefined,
      mockOverview
    );
    expect(await controller.overview({ id: "u1" })).toEqual({ totalRules: 1 });
  });
});
