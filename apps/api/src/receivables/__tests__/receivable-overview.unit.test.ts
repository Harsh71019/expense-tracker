import { describe, expect, it, vi } from "vitest";

import { focusedTestDouble } from "../../test/mock-drizzle.js";
import { ReceivableController } from "../receivable.controller.js";
import { ReceivableService } from "../receivable.service.js";

const USER_ID = "user-1";
const REC_1 = "11111111-1111-4111-8111-111111111111";
const REC_2 = "22222222-2222-4222-8222-222222222222";
const REC_3 = "33333333-3333-4333-8333-333333333333";

describe("Receivables overview", () => {
  it("delegates controller getOverview to ReceivableService", async () => {
    const getOverview = vi.fn().mockResolvedValue({ summary: {} });
    const controller = new ReceivableController(
      focusedTestDouble({ getOverview }),
      focusedTestDouble({})
    );

    await controller.getOverview({ id: USER_ID });
    expect(getOverview).toHaveBeenCalledWith(USER_ID);
  });

  it("computes aging buckets, recovery rate, overdue totals, and counterparty breakdown", async () => {
    const now = new Date("2026-12-13T10:00:00.000Z");

    const rows = [
      {
        id: REC_1,
        userId: USER_ID,
        counterpartyName: "Rohan",
        openedAt: new Date("2026-12-01T00:00:00.000Z"), // 12d -> <30d
        dueAt: new Date("2026-12-10T00:00:00.000Z"), // overdue
        createdAt: now,
        updatedAt: now,
        outstandingMinor: 300_000,
        confirmedRepaidMinor: 100_000,
        repaymentCount: 1,
        hasEffectiveOpening: true,
        hasAnyOpeningEver: true
      },
      {
        id: REC_2,
        userId: USER_ID,
        counterpartyName: "Priya",
        openedAt: new Date("2026-10-15T00:00:00.000Z"), // 59d -> 30-90d
        createdAt: now,
        updatedAt: now,
        outstandingMinor: 200_000,
        confirmedRepaidMinor: 0,
        repaymentCount: 0,
        hasEffectiveOpening: true,
        hasAnyOpeningEver: true
      },
      {
        id: REC_3,
        userId: USER_ID,
        counterpartyName: "Rohan",
        openedAt: new Date("2026-08-01T00:00:00.000Z"), // settled
        createdAt: now,
        updatedAt: now,
        outstandingMinor: 0,
        confirmedRepaidMinor: 500_000,
        repaymentCount: 2,
        hasEffectiveOpening: true,
        hasAnyOpeningEver: true
      }
    ];

    const service = new ReceivableService(
      focusedTestDouble({}),
      focusedTestDouble({
        listAllWithBalance: vi.fn().mockResolvedValue(rows),
        repaidInPeriod: vi.fn().mockResolvedValue({ totalMinor: 100_000, count: 1 })
      }),
      focusedTestDouble({}),
      focusedTestDouble({})
    );

    const overview = await service.getOverview(USER_ID, now);

    expect(overview.summary).toMatchObject({
      totalOutstandingMinor: 500_000,
      totalConfirmedRepaidMinor: 600_000,
      totalOriginalPrincipalMinor: 1_100_000,
      recoveryRatePct: 55,
      activeCount: 2,
      settledCount: 1,
      overdueCount: 1,
      overdueMinor: 300_000,
      repaidLast30dMinor: 100_000,
      repaidLast30dCount: 1,
      counterpartyCount: 2
    });

    expect(overview.agingBuckets).toEqual([
      { bucket: "lt_30d", label: "< 30 days", count: 1, outstandingMinor: 300_000, sharePct: 60 },
      { bucket: "d30_90", label: "30–90 days", count: 1, outstandingMinor: 200_000, sharePct: 40 },
      { bucket: "gt_90d", label: "90+ days", count: 0, outstandingMinor: 0, sharePct: 0 }
    ]);

    expect(overview.byCounterparty[0]).toMatchObject({
      counterpartyName: "Rohan",
      activeCount: 1,
      settledCount: 1,
      outstandingMinor: 300_000,
      confirmedRepaidMinor: 600_000,
      recoveryRatePct: 67,
      overdueCount: 1,
      shareOfOutstandingPct: 60
    });
  });
});
