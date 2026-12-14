import type { CashflowForecastSnapshot } from "@treasury-ops/shared";
import { describe, expect, it, vi } from "vitest";

import { DependencyUnavailableError } from "../../../common/errors/dependency-unavailable.error.js";
import type { ForecastingQueue } from "../forecasting.queue.js";
import type { ForecastInputs } from "../forecasting.repository.js";
import { ForecastingService } from "../forecasting.service.js";

const AS_OF = new Date("2026-08-16T00:00:00.000Z");

function snapshot(horizonDays: 30 | 60 | 90): CashflowForecastSnapshot {
  return {
    id: "3fa85f64-5717-4562-b3fc-2c963f66beef",
    asOf: AS_OF,
    horizonDays,
    modelVersion: 1,
    inputWatermark: {
      asOf: AS_OF,
      latestOccurredAt: null,
      latestUpdatedAt: null,
      rowCount: 0,
      digest: "a".repeat(64)
    },
    sufficiency: { status: "sufficient", observationCount: 365, minimumRequired: 35 },
    resources: {
      rowsScanned: 0,
      runtimeMs: 1,
      rowBudgetHit: false,
      timedOut: false,
      outcome: { status: "completed" }
    },
    model: "trailing_median",
    pointBalanceMinor: 9_000,
    range: {
      lowerMinor: 8_000,
      upperMinor: 9_500,
      observedCoverageBps: 8_000,
      label: "historical_range"
    },
    assumptions: {
      liquidBalanceMinor: 10_000,
      knownRecurringInflowMinor: 0,
      knownRecurringOutflowMinor: 0,
      creditCardBillsDueMinor: 0,
      excludedCreditCardPurchaseCount: 0,
      excludedTransferCount: 0,
      variableSpendExcludedRecurringCount: 0,
      asOfDeterministic: true
    },
    metrics: {
      evaluatedOriginCount: 10,
      maeMinor: 100,
      maseBps: null,
      baselineMaeMinor: null,
      residualCount: 10,
      observedCoverageBps: 8_000,
      eligibleForHorizon: horizonDays === 30
    },
    shortfall: {
      hasPotentialShortfall: false,
      firstPotentialShortfallDate: null,
      conservativeBalanceMinor: 8_000,
      mode: "read_only"
    },
    computedAt: AS_OF
  };
}

type RepoMock = {
  findLatest: ReturnType<typeof vi.fn>;
  findScheduleInputs: ReturnType<typeof vi.fn>;
  findHistory: ReturnType<typeof vi.fn>;
  findInputs: ReturnType<typeof vi.fn>;
  insertSnapshot: ReturnType<typeof vi.fn>;
};

function makeService(
  latest: Partial<Record<30 | 60 | 90, CashflowForecastSnapshot>>,
  queue?: Pick<ForecastingQueue, "enqueue">
): { service: ForecastingService; repo: RepoMock } {
  const repo: RepoMock = {
    findLatest: vi.fn(async (_userId: string, days: 30 | 60 | 90) => latest[days] ?? null),
    findScheduleInputs: vi.fn(async () => ({ knownStreams: [], billsDue: [] })),
    findHistory: vi.fn(async () => []),
    findInputs: vi.fn(),
    insertSnapshot: vi.fn(async (_userId: string, value: CashflowForecastSnapshot) => value)
  };
  // @ts-expect-error - partial repository/queue doubles for unit testing
  const service = new ForecastingService(repo, queue);
  return { service, repo };
}

describe("ForecastingService.getOverview", () => {
  it("returns pending with horizon availability when no snapshot exists", async () => {
    const { service, repo } = makeService({});
    await expect(service.getOverview("u1", 60)).resolves.toEqual({
      status: "pending",
      horizonDays: 60,
      horizons: [
        { horizonDays: 30, available: false, eligible: false },
        { horizonDays: 60, available: false, eligible: false },
        { horizonDays: 90, available: false, eligible: false }
      ]
    });
    expect(repo.findScheduleInputs).not.toHaveBeenCalled();
  });

  it("falls back to the nearest available horizon and reads schedule as of the snapshot", async () => {
    const { service, repo } = makeService({ 30: snapshot(30) });
    const overview = await service.getOverview("u1", 90);
    expect(overview.status).toBe("ready");
    expect(overview.horizonDays).toBe(30);
    expect(repo.findScheduleInputs).toHaveBeenCalledWith("u1", AS_OF);
    expect(repo.findHistory).toHaveBeenCalledWith("u1", 30, 30);
    expect(overview.horizons).toEqual([
      { horizonDays: 30, available: true, eligible: true },
      { horizonDays: 60, available: false, eligible: false },
      { horizonDays: 90, available: false, eligible: false }
    ]);
  });

  it("uses the requested horizon when its snapshot exists", async () => {
    const { service } = makeService({ 30: snapshot(30), 90: snapshot(90) });
    const overview = await service.getOverview("u1", 90);
    expect(overview.horizonDays).toBe(90);
    if (overview.status !== "ready") throw new Error("expected ready overview");
    expect(overview.path).toHaveLength(91);
  });
});

describe("ForecastingService.requestRecompute", () => {
  it("enqueues an on-demand job keyed by the idempotency key", async () => {
    const enqueue = vi.fn(async () => undefined);
    const { service } = makeService({}, { enqueue });
    const key = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
    await service.requestRecompute("u1", key, AS_OF);
    expect(enqueue).toHaveBeenCalledWith("u1", AS_OF, { requestKey: key });
  });

  it("fails as a retryable dependency error when the queue is not wired", async () => {
    const { service } = makeService({});
    await expect(
      service.requestRecompute("u1", "6f9619ff-8b86-4d11-b42d-00c04fc964ff", AS_OF)
    ).rejects.toBeInstanceOf(DependencyUnavailableError);
  });
});

describe("ForecastingService.computeUser", () => {
  it("reads inputs once and persists one snapshot per horizon", async () => {
    const { service, repo } = makeService({});
    const input: ForecastInputs = {
      transactions: [],
      recurringTransactionIds: new Set(),
      knownStreams: [
        {
          transactionType: "income",
          cadence: "monthly",
          amountMinor: 5_000,
          nextExpectedDate: "2026-08-20",
          label: "payroll"
        }
      ],
      liquidBalanceMinor: 10_000,
      billsDue: [],
      watermark: {
        asOf: AS_OF,
        latestOccurredAt: null,
        latestUpdatedAt: null,
        rowCount: 0,
        digest: "b".repeat(64)
      },
      rowBudgetHit: false
    };
    repo.findInputs.mockResolvedValue(input);

    const snapshots = await service.computeUser("u1", AS_OF);

    expect(repo.findInputs).toHaveBeenCalledTimes(1);
    expect(snapshots.map((value) => value.horizonDays)).toEqual([30, 60, 90]);
    expect(repo.insertSnapshot).toHaveBeenCalledTimes(3);
    // Monthly income lands 1x in 30d, 2x in 60d, 3x in 90d.
    expect(snapshots.map((value) => value.assumptions.knownRecurringInflowMinor)).toEqual([
      5_000, 10_000, 15_000
    ]);
    // Range calibration is only validated for 30 days; longer horizons never claim eligibility.
    expect(snapshots[1]?.metrics.eligibleForHorizon).toBe(false);
    expect(snapshots[2]?.metrics.eligibleForHorizon).toBe(false);
  });
});
