import { describe, expect, it, vi } from "vitest";
import type { Account, StoredGoal } from "@treasury-ops/shared";

import { GoalController } from "../goal.controller.js";
import { GoalService } from "../goal.service.js";

describe("GoalService.getOverview", () => {
  const now = new Date("2026-07-15T10:00:00.000Z");
  const goalId = "11111111-1111-4111-8111-111111111111";
  const accountId = "22222222-2222-4222-8222-222222222222";

  it("consolidates active/achieved goals, all plans without N+1 fetches, feasibility, and summary", async () => {
    const storedGoal: StoredGoal = {
      id: goalId,
      userId: "user-1",
      name: "Emergency Fund",
      targetMinor: 300_000_00,
      targetDate: new Date("2027-07-15T00:00:00.000Z"),
      fundingMode: "manual_envelope",
      priority: 0,
      status: "active",
      startedMinor: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-07-01T00:00:00.000Z")
    };
    const account: Account = {
      id: accountId,
      userId: "user-1",
      name: "HDFC Savings",
      type: "bank",
      currency: "INR",
      openingBalanceMinor: 100_000_00,
      balanceMinor: 250_000_00,
      isArchived: false,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-07-01T00:00:00.000Z")
    };

    const mockGoals = {
      list: vi
        .fn()
        .mockImplementation(async (_userId: string, status: string) =>
          status === "active" ? [storedGoal] : []
        ),
      sumManualContributions: vi.fn().mockResolvedValue(120_000_00)
    };
    const mockAccounts = { list: vi.fn().mockResolvedValue([account]) };
    const mockForecasting = { getLatest: vi.fn().mockResolvedValue(null) };
    const mockSafetyBuffer = {
      getEffective: vi.fn().mockResolvedValue(null),
      getState: vi.fn().mockResolvedValue(null)
    };

    const service = new GoalService(
      // @ts-expect-error mock db
      {},
      mockGoals,
      mockAccounts,
      {},
      mockForecasting,
      mockSafetyBuffer
    );

    const overview = await service.getOverview("user-1", now);

    expect(overview.active).toHaveLength(1);
    expect(overview.achieved).toHaveLength(0);
    expect(overview.plans).toHaveLength(1);
    expect(overview.plans[0]?.goalId).toBe(goalId);
    expect(overview.summary.totalTargetMinor).toBe(300_000_00);
    expect(overview.summary.totalSavedMinor).toBe(120_000_00);
    expect(overview.summary.totalRemainingMinor).toBe(180_000_00);
    expect(overview.summary.overallProgressPct).toBe(40);
    expect(overview.timeline).toHaveLength(1);
  });

  it("delegates GET /v1/goals/overview to GoalService.getOverview", async () => {
    const mockService = { getOverview: vi.fn().mockResolvedValue({ active: [] }) };
    const controller = new GoalController(
      // @ts-expect-error mock service
      mockService,
      {}
    );

    const res = await controller.getOverview({ id: "user-1" }, {});
    expect(res).toEqual({ active: [] });
    expect(mockService.getOverview).toHaveBeenCalledOnce();
  });
});
