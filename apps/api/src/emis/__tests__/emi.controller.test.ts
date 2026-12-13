import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../auth/auth.guard.js";
import { EmiController } from "../emi.controller.js";

const USER: AuthenticatedUser = { id: "user-1" };
const PLAN_ID = "11111111-1111-4111-8111-111111111111";
const ACCOUNT_ID = "22222222-2222-4222-8222-222222222222";
const KEY = "33333333-3333-4333-8333-333333333333";

function mockResponse(): {
  status: ReturnType<typeof vi.fn>;
  setHeader: ReturnType<typeof vi.fn>;
} {
  const response = { status: vi.fn(), setHeader: vi.fn() };
  response.status.mockReturnValue(response);
  return response;
}

describe("EmiController", () => {
  it("delegates list and getSummary with parsed user and query", async () => {
    const listMock = vi.fn().mockResolvedValue({
      items: [],
      pageInfo: { nextCursor: null, hasMore: false, limit: 50 }
    });
    const summaryMock = vi.fn().mockResolvedValue({
      totalActivePlans: 0,
      totalCompletedPlans: 0,
      totalCancelledPlans: 0,
      totalObservedInstallments: 0,
      totalOriginalPrincipalMinor: 0,
      totalBilledPrincipalMinor: 0,
      totalBilledInterestMinor: 0,
      totalRemainingPrincipalMinor: 0,
      upcomingInstallmentsCount: 0,
      nextExpectedTotalMinor: 0,
      byAccount: []
    });

    // @ts-expect-error - focused controller unit test uses service doubles.
    const controller = new EmiController({ list: listMock, getSummary: summaryMock }, {});

    await controller.list(USER, { status: "active", limit: "25" });
    expect(listMock).toHaveBeenCalledWith(USER.id, { status: "active", limit: 25 });

    await controller.getSummary(USER);
    expect(summaryMock).toHaveBeenCalledWith(USER.id);
  });

  it("delegates getOverview with parsed user", async () => {
    const overviewMock = vi.fn().mockResolvedValue({
      summary: {
        totalActivePlans: 0,
        totalCompletedPlans: 0,
        totalCancelledPlans: 0,
        totalObservedInstallments: 0,
        totalOriginalPrincipalMinor: 0,
        totalBilledPrincipalMinor: 0,
        totalBilledInterestMinor: 0,
        totalRemainingPrincipalMinor: 0,
        upcomingInstallmentsCount: 0,
        nextExpectedTotalMinor: 0,
        totalProjectedInterestMinor: 0,
        principalPaidPct: 0,
        avgInterestRateBps: null
      },
      byAccount: [],
      monthlySchedule: [],
      plans: []
    });

    // @ts-expect-error - focused controller unit test uses service doubles.
    const controller = new EmiController({ getOverview: overviewMock }, {});

    await controller.getOverview(USER);
    expect(overviewMock).toHaveBeenCalledWith(USER.id);
  });

  it("sets Location header on create and Idempotency-Replayed on replay", async () => {
    const createMock = vi
      .fn()
      .mockResolvedValueOnce({ result: { id: PLAN_ID }, replayed: false })
      .mockResolvedValueOnce({ result: { id: PLAN_ID }, replayed: true });

    // @ts-expect-error - focused controller unit test uses service doubles.
    const controller = new EmiController({}, { create: createMock });

    const body = {
      accountId: ACCOUNT_ID,
      name: "Amazon Pay Plan",
      originalPrincipalMinor: 250_000,
      totalInstallments: 6,
      startDate: "2026-01-10T00:00:00.000Z"
    };

    const first = mockResponse();
    // @ts-expect-error - mock Express response double for unit test.
    await controller.create(USER, body, KEY, first);
    expect(first.setHeader).toHaveBeenCalledWith("Location", `/api/v1/emis/${PLAN_ID}`);

    const second = mockResponse();
    // @ts-expect-error - mock Express response double for unit test.
    await controller.create(USER, body, KEY, second);
    expect(second.status).toHaveBeenCalledWith(200);
    expect(second.setHeader).toHaveBeenCalledWith("Idempotency-Replayed", "true");
  });
});
