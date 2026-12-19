import { describe, expect, it, vi } from "vitest";
import type { SpendingWarning } from "@treasury-ops/shared";

import { SpendingWarningsController } from "../spending-warnings.controller.js";
import { SpendingWarningsService } from "../spending-warnings.service.js";

describe("SpendingWarningsService.getOverview", () => {
  it("summarizes active warnings, severity counts, savings potential, and category spikes", async () => {
    const spikeWarning: SpendingWarning = {
      id: "11111111-1111-4111-8111-111111111111",
      userId: "user-1",
      fingerprint: "v1:cat:dining",
      kind: "category_spend_spike",
      severity: "high",
      status: "active",
      categoryId: "22222222-2222-4222-8222-222222222222",
      windowStart: new Date("2026-07-01T00:00:00.000Z"),
      windowEnd: new Date("2026-07-15T00:00:00.000Z"),
      evidence: {
        kind: "category_spend_spike",
        categoryId: "22222222-2222-4222-8222-222222222222",
        categoryName: "Dining",
        currentMinor: 450_000,
        baselineMedianMinor: 200_000,
        deltaMinor: 250_000,
        ratioBasisPoints: 22_500,
        windowStart: new Date("2026-07-01T00:00:00.000Z"),
        windowEnd: new Date("2026-07-15T00:00:00.000Z"),
        baselineWindowCount: 6,
        baselineExpenseCount: 12,
        currentExpenseCount: 5
      },
      detectorVersion: 1,
      firstDetectedAt: new Date("2026-07-15T00:00:00.000Z"),
      lastDetectedAt: new Date("2026-07-15T00:00:00.000Z")
    };

    const mockRepo = {
      list: vi.fn().mockResolvedValue({
        items: [spikeWarning],
        pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
      }),
      getAnalysisState: vi.fn().mockResolvedValue({
        detectorVersion: 1,
        status: "ready",
        computedAt: new Date(),
        sourceThrough: new Date(),
        historyStart: new Date("2026-01-01T00:00:00.000Z"),
        baselineExpenseCount: 40,
        eligibleKinds: ["category_spend_spike"]
      }),
      getOverviewCounts: vi.fn().mockResolvedValue({
        activeCount: 1,
        dismissedCount: 2,
        highSeverityCount: 1,
        attentionSeverityCount: 0,
        byKind: {
          overall_spend_spike: 0,
          category_spend_spike: 1,
          unusually_large_expense: 0
        }
      })
    };

    const service = new SpendingWarningsService(
      // @ts-expect-error mock db
      {},
      mockRepo,
      {}
    );

    const overview = await service.getOverview("user-1");

    expect(overview.summary.activeCount).toBe(1);
    expect(overview.summary.dismissedCount).toBe(2);
    expect(overview.summary.highSeverityCount).toBe(1);
    expect(overview.summary.estimatedMonthlySavingsMinor).toBe(250_000);
    expect(overview.summary.topAffectedCategoryName).toBe("Dining");
    expect(overview.categorySpikes).toHaveLength(1);
    expect(overview.byKind.category_spend_spike).toBe(1);
  });

  it("delegates GET /v1/spending-warnings/overview", async () => {
    const mockService = { getOverview: vi.fn().mockResolvedValue({ items: [] }) };
    const controller = new SpendingWarningsController(
      // @ts-expect-error mock service
      mockService,
      {}
    );

    const res = await controller.overview({ id: "user-1" });
    expect(res).toEqual({ items: [] });
    expect(mockService.getOverview).toHaveBeenCalledWith("user-1");
  });
});
